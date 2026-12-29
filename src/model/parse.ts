/**
 * Line parsers: M122 text to typed facts. Pure and tolerant: every parser looks for one line shape, so
 * missing, reordered and unknown lines are harmless (they stay visible in the raw view).
 * Each block cites the code that prints the line.
 */
import type { Line } from "./clean";
import { type Crash, decodeCrash } from "./crash";
import { rawText, sectionsOf, splitReports, type RawReport, type ReportKind, type Section, type SplitResult } from "./split";

export interface MinCurMax { min: number; cur: number; max: number; line: string }
export interface Seen<T> { value: T; line: string }

export interface DriverFact {
	index: number;
	/** Status words from `StandardDriverStatus::BitMeanings`, plus "ok" / "error". */
	status: Array<string>;
	/** Non-zero communication counters ("read errors" etc). */
	commsErrors: Record<string, number>;
	stepFail: boolean;
	line: string;
}

export interface SoftwareReset {
	/** "YYYY-MM-DD HH:MM" or null when the board had no clock. */
	when: string | null;
	reason: string;
	deliberate: boolean;
	availableRam: number | null;
	line: string;
}

export interface FilamentFact { driver: number; errors: number; noData: boolean; noFilament: boolean; line: string }

export interface Facts {
	firmwareName?: Seen<string>;
	firmwareVersion?: Seen<string>;
	firmwareDate?: string;
	electronics?: string;
	mode?: string;
	boardName?: string;
	/** RP2040 or RP2350 expansion board. */
	rp?: boolean;
	boardId?: string;
	uptime?: Seen<number>;
	resetCause?: Seen<string>;
	softwareReset?: SoftwareReset;
	/** Decoded crash record; absent when the last software reset was requested. */
	crash?: Crash;
	dateTime?: string;
	errorStatus?: Seen<number>;
	configError?: Seen<string>;
	mcuTemp?: MinCurMax;
	vin?: MinCurMax;
	v12?: MinCurMax;
	vinUnder?: Seen<number>;
	vinOver?: Seen<number>;
	v12Under?: Seen<number>;
	powerGood?: Seen<boolean>;
	neverUsedRam?: Seen<number>;
	sysStack?: Seen<number>;
	tasks: Array<{ name: string; freeStack: number; line: string }>;
	heapBad?: string;
	outputBuffers?: { used: number; total: number; max: number; line: string };
	slowestLoop?: Seen<number>;
	sdDetected?: Seen<boolean>;
	sdRetries?: Seen<number>;
	sdReadTime?: Seen<number>;
	drivers: Array<DriverFact>;
	hiccups?: Seen<number>;
	stepErrors?: Seen<number>;
	maxStepsLate?: Seen<number>;
	laErrors?: Seen<number>;
	underruns?: Seen<number>;
	canLost?: Seen<number>;
	canErrors?: Seen<number>;
	/** Messages received on all buses; 0 means nothing else is talking (or listening). */
	canReceived?: Seen<number>;
	canBusOff?: Seen<number>;
	canTxTimeouts?: Seen<number>;
	canSendTimeouts?: Seen<number>;
	canShutdowns?: Seen<number>;
	canSyncLosses?: Seen<number>;
	canReplyTimeout?: string;
	wifiSignal?: Seen<number>;
	wifiReconnects?: Seen<number>;
	wifiFailed?: Seen<number>;
	sbcNotConnected?: string;
	sbcDisconnects?: Seen<number>;
	sbcTimeouts?: Seen<number>;
	sbcTransferErrors?: Seen<number>;
	sbcSpiErrors?: Seen<number>;
	dsfVersion?: Seen<string>;
	dsfDeserialise?: string;
	filament: Array<FilamentFact>;
	i2cErrors?: Seen<number>;
	cc0Mismatch?: string;
}

export interface Report {
	kind: ReportKind;
	address: number | null;
	sections: Array<Section>;
	facts: Facts;
	/** Original text of this report. */
	raw: string;
	/** Sections missing from a report that should have them; empty means it looks complete. */
	missing: Array<string>;
}

export interface Decoded { reports: Array<Report>; preamble: string }

/** Words exactly as in CANlib `StandardDriverStatus::BitMeanings` (RRF3Common.h). */
export const DRIVER_WORDS = [
	"over temperature warning", "over temperature shutdown", "phase A short to ground", "phase B short to ground",
	"phase A short to Vin", "phase B short to Vin", "phase A may be disconnected", "phase B may be disconnected",
	"stalled", "external driver error", "position tolerance exceeded", "failed to maintain position",
	"not tuned/calibrated", "tuning/calibration failed", "move attempted when not tuned/calibrated",
	"standstill", "not present", "ok",
] as const;

const n = (s: string) => Number(s);
const sum = (s: string) => (s.match(/\d+/g) ?? []).reduce((a, b) => a + Number(b), 0);

type Parser = (f: Facts, m: RegExpMatchArray, line: string, section: string) => void;

const add = (prev: Seen<number> | undefined, value: number, line: string): Seen<number> =>
	// Keep the line that carried a non-zero count so a finding can quote it.
	({ value: (prev?.value ?? 0) + value, line: prev && value === 0 ? prev.line : line });

const triple = (m: RegExpMatchArray, line: string): MinCurMax => ({ min: n(m[1]), cur: n(m[2]), max: n(m[3]), line });
const NUM = "(-?\\d+(?:\\.\\d+)?)";
/** Expansion boards add a degree sign and "C" after each value (CommandProcessor.cpp GetInfo). */
const mcm = (label: string) => new RegExp(`^${label}: min ${NUM}[^\\d,]*, current ${NUM}[^\\d,]*, max ${NUM}`);

const PARSERS: Array<[RegExp, Parser]> = [
	// RepRap::GetDiagnosticsPart part 0 (RepRap.cpp; the STM32 port adds " (board)" after the name).
	[/^(RepRapFirmware(?: for [^()]*?)?)(?: \(([^)]*)\))? version (\S+)(?: \(([^)]*)\))? running on (.*?)(?: \((standalone|SBC|expansion) mode\))?$/, (f, m, line) => {
		f.firmwareName = { value: m[1].trim(), line };
		if (m[2]) f.boardName = m[2];
		f.firmwareVersion = { value: m[3], line };
		f.firmwareDate = m[4];
		f.electronics = m[5];
		f.mode = m[6];
	}],
	// Platform::AppendBoardAndFirmwareDetails (Duet3Expansion Platform.cpp).
	// RP2040/RP2350 boards add the chip: "Duet SB2040PROMAX3 (RP2040) firmware version ...".
	[/^Duet (\S+)(?: \([^)]*\))?(?: rev (.*?))? firmware version (\S+)(?: \(([^)]*)\))?/, (f, m, line) => {
		f.boardName = m[1];
		f.firmwareVersion = { value: m[3], line };
		f.firmwareDate = m[4];
	}],
	[/^Duet \S+ \(RP2\d{3}[AB]?\) firmware version/, (f) => { f.rp = true; }],
	[/^Board ID:\s*(\S+)/, (f, m) => { f.boardId = m[1]; }],
	// Platform::Diagnostics part 0 (Platform.cpp) and Tasks::Diagnostics (Duet3Expansion Tasks.cpp; several words may follow "cause:").
	[/^Last reset (\d+):(\d\d):(\d\d) ago, cause:\s*(.*)$/, (f, m, line) => {
		f.uptime = { value: n(m[1]) * 3600 + n(m[2]) * 60 + n(m[3]), line };
		f.resetCause = { value: m[4].trim(), line };
	}],
	// SoftwareResetData::PrintPart1 (SoftwareReset.cpp; reason words from ReasonText[]).
	[/^Last software reset (?:at (\d{4}-\d\d-\d\d \d\d:\d\d)|time unknown), reason: (deliberate )?(\w+)(?:.*?available RAM (-?\d+))?/, (f, m, line) => {
		f.softwareReset = { when: m[1] ?? null, deliberate: !!m[2], reason: m[3], availableRam: m[4] === undefined ? null : n(m[4]), line };
	}],
	[/^Date\/time:\s*(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/, (f, m) => { f.dateTime = m[1]; }],
	// Platform::Diagnostics part 3; bit meanings are enum ErrorCode in Platform.h.
	[/^Error status: (0x[0-9a-fA-F]+)/, (f, m, line) => { f.errorStatus = { value: parseInt(m[1], 16), line }; }],
	// RepRap::GetDiagnosticsPart part 1.
	[/^Error in .+ line \d+ while starting up: .*/, (f, m, line) => { f.configError = { value: m[0], line }; }],
	// Platform::Diagnostics part 4; CommandProcessor.cpp diagnostics part 4 on expansion boards.
	[mcm("MCU temperature"), (f, m, line) => { f.mcuTemp = triple(m, line); }],
	[mcm("(?:Supply voltage|VIN voltage)"), (f, m, line) => { f.vin = triple(m, line); }],
	[mcm("(?:12V rail voltage|V12 voltage)"), (f, m, line) => { f.v12 = triple(m, line); }],
	[/^Supply voltage:.*under voltage events: (\d+)/, (f, m, line) => { f.vinUnder = { value: n(m[1]), line }; }],
	[/^Supply voltage:.*over voltage events: (\d+)/, (f, m, line) => { f.vinOver = { value: n(m[1]), line }; }],
	[/^Supply voltage:.*power good: (yes|no)/, (f, m, line) => { f.powerGood = { value: m[1] === "yes", line }; }],
	[/^12V rail voltage:.*under voltage events: (\d+)/, (f, m, line) => { f.v12Under = { value: n(m[1]), line }; }],
	// Tasks::Diagnostics: mainboard (Tasks.cpp) and expansion (Duet3Expansion Tasks.cpp) wording.
	[/(?:never used|Never used RAM) (-?\d+)/, (f, m, line) => { f.neverUsedRam = { value: n(m[1]), line }; }],
	[/free (?:sys|system) stack (-?\d+)/, (f, m, line) => { f.sysStack = { value: n(m[1]), line }; }],
	// Tasks: " NAME(prio,state[ detail],cpu%,freeStackWords)".
	[/\(\d+,(?:run|running|ready|nWait|rWait|delay|delaying|susp|suspended|blocked|invalid)\b/, (f, _m, line) => {
		for (const t of line.matchAll(/([\w.]+)\(\d+,[^()]*?,(?:\d+(?:\.\d+)?%,)?(-?\d+)\)/g)) {
			f.tasks.push({ name: t[1], freeStack: n(t[2]), line });
		}
	}],
	// Heap::Diagnostics prints "Heap OK" when CheckIntegrity passes; otherwise CheckIntegrity's own text precedes the totals.
	[/^(?!Heap OK).*handles allocated\/used \d+\/\d+, heap memory/, (f, _m, line) => { f.heapBad = line; }],
	// OutputBuffer::Diagnostics (OutputMemory.cpp).
	[/^Used output buffers: (\d+) of (\d+) \((\d+) max\)/, (f, m, line) => { f.outputBuffers = { used: n(m[1]), total: n(m[2]), max: n(m[3]), line }; }],
	// RepRap::Timing (RepRap.cpp) and Network::Diagnostics.
	[/^(?:Date\/time:.*)?Slowest loop: (\d+(?:\.\d+)?)ms/, (f, m, line) => { f.slowestLoop ??= { value: n(m[1]), line }; }],
	// MassStorage::Diagnostics and DiskioAppendStats (diskio.cpp).
	[/^SD card 0 (not detected|detected)/, (f, m, line) => { f.sdDetected = { value: m[1] === "detected", line }; }],
	[/^SD card longest read time (\d+(?:\.\d+)?)ms.*?max retries (\d+)/, (f, m, line) => {
		f.sdReadTime = { value: n(m[1]), line };
		f.sdRetries = { value: n(m[2]), line };
	}],
	// Move::Diagnostics part 0 (mainboard, 3.6+) and Move::AppendDiagnostics (expansion); older DDARing::Diagnostics.
	[/hiccups(?: added)? (\d+)(?:\/(\d+))?/, (f, m, line) => { f.hiccups = add(f.hiccups, n(m[1]) + n(m[2] ?? "0"), line); }],
	[/(?:step ?errors|stepErrors) (\d+)/i, (f, m, line) => { f.stepErrors = add(f.stepErrors, n(m[1]), line); }],
	[/(?:max steps late|maxLate) (-?\d+)/, (f, m, line) => { f.maxStepsLate = { value: n(m[1]), line }; }],
	// DDARing::Diagnostics (DDARing.cpp): "LaErrors %u, Underruns [%u, %u]" (3 numbers before 3.6).
	[/LaErrors (\d+)/, (f, m, line) => { f.laErrors = add(f.laErrors, n(m[1]), line); }],
	[/Underruns \[([\d, ]+)\]/, (f, m, line) => { f.underruns = add(f.underruns, sum(m[1]), line); }],
	// CanInterface::Diagnostics: mainboard (incl. STM32 per-bus form) and expansion wording.
	[/messages queued \d+.*?\blost (\d+)/i, (f, m, line) => { f.canLost = add(f.canLost, n(m[1]), line); }],
	[/messages queued [1-9]\d*.*?\breceived (\d+)/i, (f, m, line) => { f.canReceived = add(f.canReceived, n(m[1]), line); }],
	[/messages queued \d+.*?\berrs (\d+), boc (\d+)/i, (f, m, line) => {
		f.canErrors = add(f.canErrors, n(m[1]), line);
		f.canBusOff = add(f.canBusOff, n(m[2]), line);
	}],
	[/Tx timeouts ([\d,]+)/, (f, m, line) => { f.canTxTimeouts = add(f.canTxTimeouts, sum(m[1]), line); }],
	[/^CAN messages queued .*?send timeouts (\d+)/, (f, m, line) => { f.canSendTimeouts = add(f.canSendTimeouts, n(m[1]), line); }],
	[/sync losses (\d+), timeout shutdowns (\d+)/, (f, m, line) => {
		f.canSyncLosses = { value: n(m[1]), line };
		f.canShutdowns = { value: n(m[2]), line };
	}],
	// CanInterface::SendRequestAndGetStandardReply.
	[/Timed out awaiting response from board \d+/, (f, _m, line) => { f.canReplyTimeout = line; }],
	// WiFiInterface::Diagnostics.
	[/^Signal strength (-?\d+)dBm.*?reconnections (\d+)/, (f, m, line) => {
		f.wifiSignal = { value: n(m[1]), line };
		f.wifiReconnects = { value: n(m[2]), line };
	}],
	[/^Failed messages: pending (\d+), notrdy (\d+), noresp (\d+)/, (f, m, line) => { f.wifiFailed = { value: n(m[1]) + n(m[2]) + n(m[3]), line }; }],
	// SbcInterface::Diagnostics (SbcInterface.cpp) and DataTransfer::Diagnostics (DataTransfer.cpp).
	[/^State: \d+, disconnects: (\d+), timeouts: (\d+) total/, (f, m, line) => {
		f.sbcDisconnects = { value: n(m[1]), line };
		f.sbcTimeouts = { value: n(m[2]), line };
	}],
	[/failed transfers: (\d+), checksum errors: (\d+)/, (f, m, line) => { f.sbcTransferErrors = { value: n(m[1]) + n(m[2]), line }; }],
	[/^SPI underruns (\d+), overruns (\d+)/, (f, m, line) => { f.sbcSpiErrors = { value: n(m[1]) + n(m[2]), line }; }],
	[/^Not connected$/, (f, _m, line, section) => { if (section === "SBC interface") f.sbcNotConnected = line; }],
	// DiagnosticsProvider.PrintAsync and Model/ObjectModel.cs (DuetSoftwareFramework v3.7-dev).
	[/^Duet Control Server version (\S+)/, (f, m, line) => { f.dsfVersion = { value: m[1], line }; }],
	[/^Failed to deserialize the following properties/, (f, _m, line) => { f.dsfDeserialise = line; }],
	// I2C error line: Platform::Diagnostics part 6 / CommandProcessor.cpp part 7.
	[/bus errors (\d+), naks (\d+), contentions (\d+), other errors (\d+)/, (f, m, line) => {
		f.i2cErrors = add(f.i2cErrors, n(m[1]) + n(m[3]) + n(m[4]), line);
	}],
	// StepTimer::Diagnostics.
	[/CC0 mismatch!!/, (f, _m, line) => { f.cc0Mismatch = line; }],
];

/**
 * "Driver %u: ..." appears in Move/Platform diagnostics (driver status) and in filament sensor
 * diagnostics, so the section decides which is which.
 */
function parseDriver(f: Facts, line: string, section: string): void {
	const m = line.match(/^Driver (\d+): (.*)$/);
	if (!m) return;
	const index = n(m[1]);
	const rest = m[2];
	// FilamentMonitor subclasses' Diagnostics (FilamentMonitors/*.cpp).
	const sensorLine = section === "Filament sensors" || /^(?:pos [\d.]+(?:, brightness|, errs)|no data received|no filament)/.test(rest);
	if (sensorLine) {
		const errs = rest.match(/errs: frame (\d+) parity (\d+) ovrun (\d+) pol (\d+) ovdue (\d+)/);
		f.filament.push({
			driver: index,
			errors: errs ? errs.slice(1).reduce((a, b) => a + n(b), 0) : 0,
			noData: rest.includes("no data received"),
			noFilament: rest.includes("no filament"),
			line,
		});
		return;
	}
	// StandardDriverStatus::AppendText joins words with ", "; SmartDrivers::AppendDriverStatus follows with counters.
	// The STM32 port appends the driver type to the last status word: "standstill 5160", "ok stepdir"
	// (Tmc51xxDriverState / Tmc22xxDriverState::AppendDriverStatus).
	const parts = rest.split(",").map((s) => s.trim().replace(/ (?:\d{4}|stepdir)$/, ""));
	const status = parts.filter((p) => (DRIVER_WORDS as ReadonlyArray<string>).includes(p) || p === "error");
	const commsErrors: Record<string, number> = {};
	const count = (name: string, value: number) => { if (value > 0) commsErrors[name] = value; };
	// Mainboards print "r/w errs 1/2", "DMA errs", "CC errs"; Duet3Expansion spells the words out.
	const rw = rest.match(/r\/w errs (\d+)\/(\d+)/);
	const re = rw?.[1] ?? rest.match(/\bread errors (\d+)/)?.[1];
	const we = rw?.[2] ?? rest.match(/\bwrite errors (\d+)/)?.[1];
	if (re) count("read errors", n(re));
	if (we) count("write errors", n(we));
	// TMC22xx prints "timeouts %u", TMC51xx "writes %u timeouts %u".
	const to = rest.match(/\btimeouts (\d+)/);
	if (to) count("timeouts", n(to[1]));
	const dma = rest.match(/DMA err(?:s|ors) (\d+)/);
	if (dma) count("DMA errors", n(dma[1]));
	const cc = rest.match(/CC err(?:s|ors) (\d+)/);
	if (cc) count("chopper config errors", n(cc[1]));
	f.drivers.push({ index, status, commsErrors, stepFail: /\bstepFail\b/.test(rest), line });
}

export function parseFacts(sections: Array<Section>): Facts {
	const f: Facts = { tasks: [], drivers: [], filament: [] };
	for (const section of sections) {
		for (const { text } of section.lines as Array<Line>) {
			if (!text) continue;
			for (const [re, parse] of PARSERS) {
				const m = text.match(re);
				if (m) parse(f, m, text, section.name);
			}
			parseDriver(f, text, section.name);
		}
	}
	return f;
}

/**
 * Which parts of the report should be there but are not. RRF sends the parts in a fixed order and drops
 * text silently when it runs out of output buffers (`OutputBuffer::Allocate` logs
 * `ErrorCode::OutputStarvation`), so a cut-off report is recognised by what is missing at the end.
 */
export function missingParts(kind: ReportKind, sections: Array<Section>, facts: Facts): Array<string> {
	const names = new Set(sections.map((s) => s.name.replace(/^Main|^Aux/, "")));
	const all = sections.flatMap((s) => s.lines.map((l) => l.text));
	const has = (re: RegExp) => all.some((l) => re.test(l));
	const missing: Array<string> = [];
	if (kind === "expansion") {
		// CommandProcessor.cpp GetInfo diagnostics parts 0 to 6.
		if (!facts.firmwareVersion) missing.push("firmware version");
		if (!has(/Never used RAM/)) missing.push("memory");
		if (!facts.resetCause) missing.push("last reset");
		if (!has(/^CAN messages queued/)) missing.push("CAN");
		return missing;
	}
	for (const name of ["Diagnostics", "RTOS", "Platform", "Move", "Heat", "GCodes"]) {
		if (!names.has(name)) missing.push(name);
	}
	// Order after GCodes: filament sensors, DueX/CAN, then SBC interface or network (RepRap.cpp).
	if (names.has("Network") && !has(/^(Interface state|HTTP sessions)/)) missing.push("network interface");
	if ((names.has("WiFi") || names.has("Ethernet")) && !has(/^Socket states:/)) missing.push("socket states");
	const hasNetwork = names.has("Network") || names.has("SBC interface");
	const canExpected = !/Duet 2|Duet WiFi|Duet Ethernet|Maestro|for STM32/i.test(`${facts.electronics ?? ""} ${facts.firmwareName?.value ?? ""}`);
	if (!hasNetwork && !/for STM32/i.test(facts.firmwareName?.value ?? "")) missing.push("network or SBC interface");
	if (canExpected && !names.has("CAN")) missing.push("CAN");
	return missing;
}

export function toReport(r: RawReport): Report {
	const sections = sectionsOf(r.lines);
	const facts = parseFacts(sections);
	const crash = decodeCrash(r.lines.map((l) => l.text).filter(Boolean));
	if (crash) facts.crash = crash;
	return {
		kind: r.kind,
		address: r.address,
		sections,
		facts,
		raw: rawText(r.lines),
		missing: r.kind === "unknown" ? ["start of report"] : missingParts(r.kind, sections, facts),
	};
}

export function decode(input: string): Decoded {
	const split: SplitResult = splitReports(input);
	return { reports: split.reports.map(toReport), preamble: rawText(split.preamble).trim() };
}
