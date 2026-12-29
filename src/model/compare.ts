/**
 * Compare two captures board by board. Counters that M122 resets describe only the time since the
 * previous read, so they are shown side by side and never subtracted (see capture.ts for the list).
 */
import { allFindings, type Finding } from "./findings";
import type { Decoded, Facts, Report } from "./parse";

export type CompareKind = "value" | "sinceBoot" | "sinceRead";

export const COMPARE_FIELDS: Array<{ key: string; kind: CompareKind; get: (f: Facts) => number | string | undefined }> = [
	{ key: "firmware", kind: "value", get: (f) => f.firmwareVersion?.value },
	{ key: "resetCause", kind: "value", get: (f) => f.resetCause?.value },
	{ key: "uptime", kind: "value", get: (f) => f.uptime?.value },
	{ key: "neverUsedRam", kind: "value", get: (f) => f.neverUsedRam?.value },
	{ key: "vinUnder", kind: "sinceBoot", get: (f) => f.vinUnder?.value },
	{ key: "vinOver", kind: "sinceBoot", get: (f) => f.vinOver?.value },
	{ key: "v12Under", kind: "sinceBoot", get: (f) => f.v12Under?.value },
	{ key: "vinMin", kind: "sinceRead", get: (f) => f.vin?.min },
	{ key: "mcuMax", kind: "sinceRead", get: (f) => f.mcuTemp?.max },
	{ key: "slowestLoop", kind: "sinceRead", get: (f) => f.slowestLoop?.value },
	{ key: "sdRetries", kind: "sinceRead", get: (f) => f.sdRetries?.value },
	{ key: "hiccups", kind: "sinceRead", get: (f) => f.hiccups?.value },
	{ key: "underruns", kind: "sinceRead", get: (f) => f.underruns?.value },
	{ key: "lookaheadErrors", kind: "sinceRead", get: (f) => f.laErrors?.value },
	{ key: "canLost", kind: "sinceRead", get: (f) => f.canLost?.value },
	{ key: "canErrors", kind: "sinceRead", get: (f) => f.canErrors?.value },
	{ key: "wifiReconnects", kind: "value", get: (f) => f.wifiReconnects?.value },
];

export interface Change {
	key: string;
	kind: CompareKind;
	before: number | string | undefined;
	after: number | string | undefined;
	/** Only for since-boot counters with no reset in between. */
	delta?: number;
}

export interface BoardComparison {
	board: number | null;
	onlyIn?: "before" | "after";
	reset: boolean;
	firmwareChanged: boolean;
	changes: Array<Change>;
}

export interface Comparison {
	boards: Array<BoardComparison>;
	newFindings: Array<Finding>;
	resolved: Array<Finding>;
}

export interface Capture { decoded: Decoded; /** ISO time, if known. */ time?: string }

const keyOf = (r: Report) => (r.address ?? 0);

/** True when the board restarted between the two captures. */
export function wasReset(a: Facts, b: Facts, elapsedSeconds: number | null): boolean {
	if (!a.uptime || !b.uptime) return false;
	if (b.uptime.value < a.uptime.value) return true;
	return elapsedSeconds !== null && elapsedSeconds > 0 && b.uptime.value + 60 < elapsedSeconds;
}

export function compare(before: Capture, after: Capture): Comparison {
	const elapsed = before.time && after.time ? (Date.parse(after.time) - Date.parse(before.time)) / 1000 : null;
	const map = (c: Capture) => new Map(c.decoded.reports.filter((r) => r.kind !== "unknown").map((r) => [keyOf(r), r]));
	const a = map(before);
	const b = map(after);
	const boards: Array<BoardComparison> = [];
	for (const key of [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y)) {
		const ra = a.get(key);
		const rb = b.get(key);
		const board = key === 0 ? null : key;
		if (!ra || !rb) {
			boards.push({ board, onlyIn: ra ? "before" : "after", reset: false, firmwareChanged: false, changes: [] });
			continue;
		}
		const reset = wasReset(ra.facts, rb.facts, Number.isFinite(elapsed) ? elapsed : null);
		const changes: Array<Change> = [];
		for (const field of COMPARE_FIELDS) {
			const x = field.get(ra.facts);
			const y = field.get(rb.facts);
			if (x === undefined && y === undefined) continue;
			// Since-read counters are worth showing whenever non-zero; other fields only when they differ.
			if (field.kind === "sinceRead" ? x === y && !y : x === y) continue;
			const delta = field.kind === "sinceBoot" && !reset && typeof x === "number" && typeof y === "number" ? y - x : undefined;
			changes.push({ key: field.key, kind: field.kind, before: x, after: y, ...(delta === undefined ? {} : { delta }) });
		}
		const va = ra.facts.firmwareVersion?.value;
		const vb = rb.facts.firmwareVersion?.value;
		boards.push({ board, reset, firmwareChanged: !!va && !!vb && va !== vb, changes });
	}
	const interesting = (c: Capture) => allFindings(c.decoded).filter((f) => f.level === "problem" || f.level === "check");
	const fa = interesting(before);
	const fb = interesting(after);
	const ida = new Set(fa.map((f) => f.id));
	const idb = new Set(fb.map((f) => f.id));
	return { boards, newFindings: fb.filter((f) => !ida.has(f.id)), resolved: fa.filter((f) => !idb.has(f.id)) };
}
