/**
 * Split a paste (or a set of captured replies) into one report per board, and each report into sections.
 *
 * Source: RRF `RepRap::GetDiagnosticsPart` part 0 prints "=== Diagnostics ===" (RepRap.cpp);
 * `CanInterface::RemoteDiagnostics` prints "Diagnostics for board %u:" (CanInterface.cpp); expansion
 * boards start with `Platform::AppendBoardAndFirmwareDetails` (Duet3Expansion Platform.cpp); DSF adds
 * "=== Duet Control Server ===" (DiagnosticsProvider.PrintAsync).
 */
import { type Line, toLines } from "./clean";

export type ReportKind = "main" | "expansion" | "unknown";

export interface Section {
	/** Header name, "" for lines before the first header. */
	name: string;
	lines: Array<Line>;
}

export interface RawReport {
	kind: ReportKind;
	/** CAN address for "Diagnostics for board N", otherwise null. */
	address: number | null;
	lines: Array<Line>;
}

export interface SplitResult {
	reports: Array<RawReport>;
	/** Lines that belong to no report; kept so nothing is silently dropped. */
	preamble: Array<Line>;
}

const MAIN_START = /^=== Diagnostics ===$/;
const BOARD_START = /^Diagnostics for board (\d+)\s*:?/;
/** `firmware version` line of an expansion board (only used when there is no "Diagnostics for board" line). */
const EXPANSION_VERSION = /^Duet \S.*\bfirmware version \S+/;
const HINTS = /^(=== |Last reset |Never used RAM|Driver \d+:|MCU temperature|Supply voltage|VIN voltage|Used output buffers|RAM: static|Error status:|Last software reset|Slowest loop|SD card )/;

export function splitReports(input: string): SplitResult {
	const lines = toLines(input);
	const reports: Array<RawReport> = [];
	const preamble: Array<Line> = [];
	let current: RawReport | null = null;
	const start = (kind: ReportKind, address: number | null) => {
		current = { kind, address, lines: [] };
		reports.push(current);
	};
	for (const line of lines) {
		const board = line.text.match(BOARD_START);
		if (board) start("expansion", Number(board[1]));
		else if (MAIN_START.test(line.text)) start("main", null);
		else if (!current && EXPANSION_VERSION.test(line.text)) start("expansion", null);
		if (current) (current as RawReport).lines.push(line);
		else preamble.push(line);
	}
	if (reports.length === 0 && preamble.some((l) => HINTS.test(l.text))) {
		return { reports: [{ kind: "unknown", address: null, lines: preamble }], preamble: [] };
	}
	// A cut-off paste may start mid-report; keep what came before the first marker as its own report.
	if (reports.length > 0 && preamble.filter((l) => HINTS.test(l.text)).length >= 3) {
		return { reports: [{ kind: "unknown", address: null, lines: preamble }, ...reports], preamble: [] };
	}
	return { reports, preamble };
}

/** "=== Move ===", "- WiFi -", "= Ethernet =" (older firmware used other rulings). */
const HEADER = /^(?:={1,3}|-)\s+(.*?)\s+(?:={1,3}|-)$/;

export function sectionsOf(lines: Array<Line>): Array<Section> {
	const out: Array<Section> = [{ name: "", lines: [] }];
	for (const line of lines) {
		const m = line.text.match(HEADER);
		if (m) out.push({ name: m[1], lines: [] });
		out[out.length - 1].lines.push(line);
	}
	if (out[0].lines.length === 0) out.shift();
	return out;
}

export function rawText(lines: Array<Line>): string {
	return lines.map((l) => l.raw).join("\n").replace(/\s+$/, "");
}
