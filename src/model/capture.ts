/**
 * Send M122 to the mainboard and then each CAN board, strictly one at a time.
 *
 * What a read resets (so those numbers mean "since the previous M122"): voltage and MCU temperature
 * min/max (`Platform::ResetVoltageMonitors`, `Platform::Diagnostics`), loop times (`RepRap::Timing`,
 * `Network::Diagnostics`), SD statistics (`DiskioAppendStats`), move hiccups/underruns/step counters
 * (`Move::Diagnostics`, `DDARing::Diagnostics`), driver transfer counters (`AppendDriverStatus`),
 * CAN statistics (`CanInterface::Diagnostics`), and on expansion boards their equivalents. Uptime,
 * under/over voltage event counts and the error status bits are not reset.
 */
import { rawText, splitReports } from "./split";

export interface SendsCodes {
	sendCode(code: string, fromInput?: boolean, logReply?: boolean): Promise<string | void>;
}

export interface BoardTarget {
	/** 0 for the mainboard. */
	address: number;
	name: string;
}

export interface BoardCapture {
	address: number;
	name: string;
	ok: boolean;
	/** Why it failed; the reply text if there was one. */
	error?: "timeout" | "noReply" | "badReply" | "sendFailed";
	text: string;
}

export const CAPTURE_TIMEOUT_MS = 60000;
/** Job states in which M122 (which briefly blocks the firmware) deserves a confirmation. */
export const JOB_STATES = ["processing", "pausing", "paused", "resuming", "cancelling", "simulating"];

interface ModelLike {
	boards?: Array<{ canAddress?: number | null; shortName?: string; name?: string } | null>;
	state?: { status?: string };
}

export function isJobRunning(model: unknown): boolean {
	return JOB_STATES.includes(String((model as ModelLike)?.state?.status ?? ""));
}

/** The mainboard first, then every board with a CAN address from the object model. */
export function boardTargets(model: unknown): Array<BoardTarget> {
	const boards = (model as ModelLike)?.boards ?? [];
	const label = (b: { shortName?: string; name?: string } | null | undefined) => b?.shortName || b?.name || "";
	const out: Array<BoardTarget> = [{ address: 0, name: label(boards[0]) }];
	const seen = new Set([0]);
	for (const b of boards.slice(1)) {
		const address = b?.canAddress;
		if (typeof address === "number" && address > 0 && !seen.has(address)) {
			seen.add(address);
			out.push({ address, name: label(b) });
		}
	}
	return out;
}

export function commandFor(address: number): string {
	return address === 0 ? "M122" : `M122 B${address}`;
}

/**
 * RRF keeps a G-code reply in its output buffers until every HTTP session has fetched it, or until it times out
 * after 8 s (`HttpResponder::SendGCodeReply`, `HttpSessionTimeout`). With a second browser open, the long M122
 * replies pile up, RRF answers 503, and DWC then resolves the waiting code with whatever reply is there
 * (`PollConnector.request`): often the previous board's. The real reply turns up later as a notification.
 * So: wait for the buffers when others are connected, and only accept the report of the board we asked.
 */
export const REPLY_RELEASE_MS = 9000;
const RECONNECT_MS = 20000;

/** The newest report of this board in a reply that may also hold other boards' reports; "" when it is not there. */
export function reportOf(address: number, reply: string): string {
	const own = splitReports(reply).reports.filter((r) => (address === 0 ? r.kind === "main" : r.kind === "expansion" && (r.address === address || r.address === null)));
	return own.length ? rawText(own[own.length - 1].lines) : "";
}

/** Open HTTP sessions, as printed by `HttpResponder::Diagnostics`; 1 when not printed (SBC mode). */
export function httpSessions(mainReport: string): number {
	return Number(mainReport.match(/^HTTP sessions: (\d+) of/m)?.[1] ?? 1);
}

const sleep = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms); });

export interface CaptureOptions {
	onProgress?: (done: number, total: number, next: BoardTarget) => void;
	/** Called with true while waiting for the board to free its reply memory. */
	onWaiting?: (waiting: boolean) => void;
	cancelled?: () => boolean;
	connected?: () => boolean;
	timeoutMs?: number;
}

async function captureOne(machine: SendsCodes, target: BoardTarget, timeoutMs: number): Promise<BoardCapture> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), timeoutMs); });
		// logReply false: no notification for a code that only reads details.
		const reply = await Promise.race([machine.sendCode(commandFor(target.address), false, false), timeout]);
		if (reply === null) return { ...target, ok: false, error: "timeout", text: "" };
		const text = String(reply ?? "");
		const own = reportOf(target.address, text);
		if (own) return { ...target, ok: true, text: own };
		if (!text.trim()) return { ...target, ok: false, error: "noReply", text: "" };
		// Another board's report must never be shown under this board's name.
		return { ...target, ok: false, error: "badReply", text: splitReports(text).reports.some((r) => r.kind !== "unknown") ? "" : text };
	} catch (e) {
		return { ...target, ok: false, error: "sendFailed", text: e instanceof Error ? e.message : String(e) };
	} finally {
		clearTimeout(timer);
	}
}

export async function captureBoards(machine: SendsCodes, targets: Array<BoardTarget>, opts: CaptureOptions = {}): Promise<Array<BoardCapture>> {
	const out: Array<BoardCapture> = [];
	const cancelled = () => opts.cancelled?.() ?? false;
	const connected = () => opts.connected?.() ?? true;
	const pause = async (ms: number, until?: () => boolean) => {
		opts.onWaiting?.(true);
		for (let left = ms; left > 0 && !cancelled() && !until?.(); left -= 250) await sleep(250);
		opts.onWaiting?.(false);
	};
	let shared = false;
	for (const target of targets) {
		if (cancelled()) break;
		opts.onProgress?.(out.length, targets.length, target);
		if (shared && out.length) await pause(REPLY_RELEASE_MS);
		if (!connected()) await pause(RECONNECT_MS, connected);
		if (cancelled()) break;
		let result = await captureOne(machine, target, opts.timeoutMs ?? CAPTURE_TIMEOUT_MS);
		// Only a mixed-up or lost reply is worth asking again; a board that answers with an error will do so again.
		const mixedUp = (result.error === "badReply" || result.error === "noReply") && result.text === "";
		if (mixedUp || (result.error === "sendFailed" && (shared || !connected()))) {
			shared = true;
			await pause(REPLY_RELEASE_MS);
			if (!connected()) await pause(RECONNECT_MS, connected);
			if (!cancelled() && connected()) result = await captureOne(machine, target, opts.timeoutMs ?? CAPTURE_TIMEOUT_MS);
		}
		if (target.address === 0 && httpSessions(result.text) > 1) shared = true;
		out.push(result);
	}
	return out;
}

/** One text for the decoder; boards that replied with something unusable are still included. */
export function captureText(boards: Array<BoardCapture>): string {
	return boards
		.filter((b) => b.text)
		.map((b) => (b.address !== 0 && !b.text.includes("Diagnostics for board") ? `Diagnostics for board ${b.address}:\n${b.text}` : b.text))
		.join("\n");
}
