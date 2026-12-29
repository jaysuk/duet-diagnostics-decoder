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

function classify(address: number, reply: string): BoardCapture["error"] | undefined {
	if (!reply.trim()) return "noReply";
	if (/Timed out awaiting response/i.test(reply)) return "badReply";
	const expected = address === 0 ? /=== Diagnostics ===/ : /Diagnostics for board|firmware version/;
	return expected.test(reply) ? undefined : "badReply";
}

export async function captureBoards(
	machine: SendsCodes,
	targets: Array<BoardTarget>,
	opts: { onProgress?: (done: number, total: number, next: BoardTarget) => void; cancelled?: () => boolean; timeoutMs?: number } = {},
): Promise<Array<BoardCapture>> {
	const out: Array<BoardCapture> = [];
	for (const target of targets) {
		if (opts.cancelled?.()) break;
		opts.onProgress?.(out.length, targets.length, target);
		let timer: ReturnType<typeof setTimeout> | undefined;
		try {
			const timeout = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), opts.timeoutMs ?? CAPTURE_TIMEOUT_MS); });
			const reply = await Promise.race([machine.sendCode(commandFor(target.address), false, false), timeout]);
			if (reply === null) {
				out.push({ ...target, ok: false, error: "timeout", text: "" });
			} else {
				const text = String(reply ?? "");
				const error = classify(target.address, text);
				out.push({ ...target, ok: !error, ...(error ? { error } : {}), text });
			}
		} catch (e) {
			out.push({ ...target, ok: false, error: "sendFailed", text: e instanceof Error ? e.message : String(e) });
		} finally {
			clearTimeout(timer);
		}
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
