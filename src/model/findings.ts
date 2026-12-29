/**
 * Turn facts into findings. Pure; the UI supplies the words (i18n `findings.<code>.*`).
 *
 * Thresholds are only used where the firmware source gives one; otherwise a number is reported as Info.
 */
import type { Decoded, Facts, Report } from "./parse";

export type Level = "problem" | "check" | "normal" | "info";
export const LEVEL_ORDER: Array<Level> = ["problem", "check", "normal", "info"];

export const FINDING_CODES = [
	"incomplete", "resetWatchdog", "resetBrownout", "resetInfo", "crashReset", "crashPartial", "crashTest", "deliberateReset", "errorStatus",
	"configError", "ramLow", "ramInfo", "stackExhausted", "heapBad", "outputBuffersFull", "vinUnder", "vinOver",
	"powerNotGood", "v12Under", "vinSwing", "vinInfo", "mcuTempInfo", "driverShort", "driverOverTemp", "driverTempWarning",
	"driverOpenLoad", "driverOpenLoadStandstill", "driverExternal", "driverPositionFailed", "driverPositionWarning",
	"driverError", "driverStalled", "driverComms", "driverStepFail", "driversOk", "stepErrors", "hiccups",
	"lookaheadErrors", "underruns", "stepsLate", "canLost", "canBusOff", "canErrors", "canTimeouts", "canShutdowns",
	"canSyncLosses", "canReplyTimeout", "canSilent", "sdRetries", "sdReadTime", "sdMissing", "loopTime", "firmwareMismatch",
	"wifiSignal", "wifiReconnects", "wifiFailed", "sbcNotConnected", "sbcErrors", "dsfDeserialise", "filamentErrors",
	"filamentNoData", "i2cErrors", "stepTimerMismatch",
] as const;
export type FindingCode = (typeof FINDING_CODES)[number];

export interface Finding {
	/** Stable across captures: code + board + item. */
	id: string;
	level: Level;
	code: FindingCode;
	/** CAN address of the board, null for the mainboard. */
	board: number | null;
	/** The line(s) that caused it. */
	seen: string;
	params: Record<string, string | number>;
}

/** RRF's own allowance when growing the DDA ring (`DDARing::ConfigureDDARing`: memoryNeeded += 1024). */
export const RAM_MARGIN = 1024;
/** Bits of `enum ErrorCode` (Platform.h). */
export const ERROR_BITS: Array<[number, string]> = [
	[0x01, "bad temperature"], [0x02, "bad move"], [0x04, "output buffer starvation"],
	[0x08, "output stack overflow"], [0x10, "SD card (HSMCI) timeout"],
];
/** A crash older than this is shown as "worth checking" instead of "problem". Presentation choice, not a firmware limit. */
export const RECENT_CRASH_SECONDS = 24 * 3600;

/**
 * Supply more than this far from its present value is worth checking. Presentation choice, not a firmware limit:
 * healthy real reports stay within 9 %, the one bad supply seen ranged from 3.1 to 45 V around 24 V.
 */
export const VIN_SWING = 0.2;

/** Seconds between the saved software reset and the time the report was taken, or null. */
export function crashAge(f: Facts): number | null {
	const when = f.softwareReset?.when;
	if (!when || !f.dateTime) return null;
	const a = Date.parse(when.replace(" ", "T") + "Z");
	const b = Date.parse(f.dateTime.replace(" ", "T") + "Z");
	return Number.isFinite(a) && Number.isFinite(b) && b >= a ? Math.round((b - a) / 1000) : null;
}

export function formatAge(seconds: number): string {
	if (seconds >= 172800) return `${Math.floor(seconds / 86400)} d`;
	if (seconds >= 3600) return `${Math.floor(seconds / 3600)} h`;
	return `${Math.floor(seconds / 60)} min`;
}

export function findingsFor(report: Report): Array<Finding> {
	const f = report.facts;
	const board = report.address;
	const out: Array<Finding> = [];
	const push = (level: Level, code: FindingCode, seen: string, params: Finding["params"] = {}, item = "") => {
		out.push({ id: [code, board ?? "main", item].join("|"), level, code, board, seen, params });
	};
	const positive = (v: { value: number; line: string } | undefined, level: Level, code: FindingCode) => {
		if (v && v.value > 0) push(level, code, v.line, { count: v.value });
	};

	if (report.missing.length) push("check", "incomplete", "", { missing: report.missing.join(", ") });

	// Reset reasons: Platform::GetResetReasonText (Platform.cpp, incl. STM32) and Duet3Expansion Tasks.cpp.
	if (f.resetCause) {
		const c = f.resetCause.value;
		const line = f.resetCause.line;
		if (/watchdog/i.test(c)) {
			// SAM4 Duets can't tell a watchdog from the reset button ("reset button or watchdog").
			push(/or watchdog/i.test(c) ? "check" : "problem", "resetWatchdog", line, { cause: c });
		} else if (/brownout/i.test(c) && !/power up or brownout/i.test(c)) {
			// STM32 brown-out flags can't be told apart from a normal power cycle with certainty.
			push(/^brownout$/i.test(c) ? "check" : "problem", "resetBrownout", line, { cause: c });
		} else {
			push("info", "resetInfo", line, { cause: c });
		}
	}

	const sr = f.softwareReset;
	if (sr) {
		const age = crashAge(f);
		const params = { reason: sr.reason, age: age === null ? "?" : formatAge(age) };
		// SoftwareResetReason::user is M999 and ::erase is the firmware erase command (SoftwareReset.h).
		if (sr.reason === "User" || sr.reason === "Erase") {
			push("normal", "deliberateReset", sr.line, params);
		} else if (sr.deliberate) {
			push("normal", "crashTest", sr.line, params);
		} else if (f.crash?.partial) {
			push("check", "crashPartial", sr.line, params);
		} else {
			const justNow = f.resetCause?.value === "software" && f.uptime !== undefined && age !== null && age - f.uptime.value < 120;
			push(justNow || (age !== null && age < RECENT_CRASH_SECONDS) ? "problem" : "check", "crashReset", sr.line, params);
		}
	}

	if (f.errorStatus && f.errorStatus.value !== 0) {
		const names = ERROR_BITS.filter(([bit]) => f.errorStatus!.value & bit).map(([, name]) => name);
		push("check", "errorStatus", f.errorStatus.line, { errors: names.join(", ") || "unknown" });
	}
	if (f.configError) push("problem", "configError", f.configError.line);

	if (f.neverUsedRam) {
		const low = f.neverUsedRam.value < RAM_MARGIN;
		push(low ? "check" : "info", low ? "ramLow" : "ramInfo", f.neverUsedRam.line, { bytes: f.neverUsedRam.value });
	}
	// Tasks.cpp: the printed value is the high water mark minus the 4 words FreeRTOS checks, so <= 0 means they were touched.
	for (const t of f.tasks) {
		if (t.freeStack <= 0) push("problem", "stackExhausted", t.line, { task: t.name, words: t.freeStack }, t.name);
	}
	// A healthy RP2040 board reports 0 here after days of use, so the figure says nothing on those chips.
	if (f.sysStack && f.sysStack.value <= 0 && !f.rp) push("problem", "stackExhausted", f.sysStack.line, { task: "system", words: f.sysStack.value }, "system");
	if (f.heapBad) push("problem", "heapBad", f.heapBad);
	if (f.outputBuffers && f.outputBuffers.max >= f.outputBuffers.total) push("check", "outputBuffersFull", f.outputBuffers.line);

	// Platform.cpp counts an event each time VIN crosses its limits; counted since power up.
	positive(f.vinUnder, "check", "vinUnder");
	positive(f.vinOver, "problem", "vinOver");
	positive(f.v12Under, "check", "v12Under");
	if (f.powerGood && !f.powerGood.value) push("check", "powerNotGood", f.powerGood.line);
	if (f.vin) {
		const { min, cur, max, line } = f.vin;
		// With no power at all the "power not good" finding already says what matters.
		const swing = f.powerGood?.value !== false && (min < cur * (1 - VIN_SWING) || max > cur * (1 + VIN_SWING));
		push(swing ? "check" : "info", swing ? "vinSwing" : "vinInfo", line, { min, cur, max, percent: VIN_SWING * 100 });
	}
	if (f.mcuTemp) push("info", "mcuTempInfo", f.mcuTemp.line, { min: f.mcuTemp.min, cur: f.mcuTemp.cur, max: f.mcuTemp.max });

	let healthyDrivers = 0;
	for (const d of f.drivers) {
		const driver = d.index;
		const item = String(d.index);
		const before = out.length;
		const hit = (words: RegExp, level: Level, code: FindingCode) => {
			const found = d.status.filter((s) => words.test(s));
			if (found.length) push(level, code, d.line, { driver, status: found.join(", ") }, item);
		};
		hit(/short to/, "problem", "driverShort");
		hit(/over temperature shutdown/, "problem", "driverOverTemp");
		hit(/over temperature warning/, "check", "driverTempWarning");
		// Open load is only meaningful while the motor moves: TMC drivers often report it at standstill.
		if (d.status.includes("standstill")) hit(/may be disconnected/, "info", "driverOpenLoadStandstill");
		else hit(/may be disconnected/, "check", "driverOpenLoad");
		hit(/external driver error/, "problem", "driverExternal");
		hit(/failed to maintain position|tuning\/calibration failed|move attempted/, "problem", "driverPositionFailed");
		hit(/position tolerance exceeded|not tuned/, "check", "driverPositionWarning");
		hit(/^error$/, "problem", "driverError");
		hit(/stalled/, "info", "driverStalled");
		const comms = Object.entries(d.commsErrors);
		// A single write error and nothing else is what healthy TMC22xx boards show (posted reports, a real Mini 5+).
		const startUpOnly = comms.length === 1 && d.commsErrors["write errors"] === 1;
		if (comms.length && !startUpOnly) push("check", "driverComms", d.line, { driver, detail: comms.map(([k, v]) => `${k} ${v}`).join(", ") }, item);
		if (d.stepFail) push("check", "driverStepFail", d.line, { driver }, item);
		if (out.length === before && !d.status.includes("not present")) healthyDrivers++;
	}
	if (healthyDrivers) push("normal", "driversOk", "", { count: healthyDrivers });

	positive(f.stepErrors, "problem", "stepErrors");
	positive(f.hiccups, "info", "hiccups");
	positive(f.laErrors, "check", "lookaheadErrors");
	positive(f.underruns, "info", "underruns");
	positive(f.maxStepsLate, "info", "stepsLate");
	positive(f.canLost, "check", "canLost");
	positive(f.canBusOff, "problem", "canBusOff");
	// With no other board on the bus nothing acknowledges the mainboard's time sync messages, so errors and
	// timeouts climb on every healthy single-board machine.
	const silent = report.kind === "main" && f.canReceived?.value === 0;
	if (silent) push("info", "canSilent", f.canReceived!.line);
	else positive(f.canErrors, "check", "canErrors");
	const timeouts = (f.canTxTimeouts?.value ?? 0) + (f.canSendTimeouts?.value ?? 0);
	if (timeouts > 0 && !silent) push("check", "canTimeouts", (f.canTxTimeouts?.value ? f.canTxTimeouts : f.canSendTimeouts)!.line, { count: timeouts });
	positive(f.canShutdowns, "check", "canShutdowns");
	positive(f.canSyncLosses, "check", "canSyncLosses");
	if (f.canReplyTimeout) push("check", "canReplyTimeout", f.canReplyTimeout);
	// diskio.cpp counts retries of a sector transfer; it gives up after MaxSdCardTries (5).
	positive(f.sdRetries, "check", "sdRetries");
	if (f.sdReadTime) push("info", "sdReadTime", f.sdReadTime.line, { ms: f.sdReadTime.value });
	if (f.sdDetected && !f.sdDetected.value && f.mode !== "SBC") push("check", "sdMissing", f.sdDetected.line);
	if (f.slowestLoop) push("info", "loopTime", f.slowestLoop.line, { ms: f.slowestLoop.value });
	if (f.wifiSignal) push("info", "wifiSignal", f.wifiSignal.line, { dbm: f.wifiSignal.value });
	positive(f.wifiReconnects, "check", "wifiReconnects");
	positive(f.wifiFailed, "check", "wifiFailed");
	if (f.sbcNotConnected) push("problem", "sbcNotConnected", f.sbcNotConnected);
	const sbc = [f.sbcDisconnects, f.sbcTimeouts, f.sbcTransferErrors, f.sbcSpiErrors].filter((v) => v && v.value > 0);
	if (sbc.length) push("check", "sbcErrors", sbc.map((v) => v!.line).join("\n"), { count: sbc.reduce((a, v) => a + v!.value, 0) });
	if (f.dsfDeserialise) push("check", "dsfDeserialise", f.dsfDeserialise);
	for (const s of f.filament) {
		if (s.errors > 0) push("check", "filamentErrors", s.line, { driver: s.driver, count: s.errors }, String(s.driver));
		if (s.noData) push("check", "filamentNoData", s.line, { driver: s.driver }, String(s.driver));
	}
	positive(f.i2cErrors, "check", "i2cErrors");
	if (f.cc0Mismatch) push("check", "stepTimerMismatch", f.cc0Mismatch);
	return out;
}

/** Findings that need more than one board: expansion firmware differing from the mainboard's. */
export function crossBoardFindings(reports: Array<Report>): Array<Finding> {
	const main = reports.find((r) => r.kind === "main" && r.facts.firmwareVersion);
	const mainVersion = main?.facts.firmwareVersion?.value;
	if (!mainVersion) return [];
	// The STM32 port numbers its own builds "3.7.1+1"; expansion boards carry the plain version.
	const base = (v: string) => v.replace(/\+\d+$/, "");
	const minor = (v: string) => v.split(".").slice(0, 2).join(".");
	const out: Array<Finding> = [];
	for (const r of reports) {
		const v = r.facts.firmwareVersion;
		if (r.kind !== "expansion" || !v || base(v.value) === base(mainVersion)) continue;
		out.push({
			id: ["firmwareMismatch", r.address ?? "main", ""].join("|"),
			level: minor(v.value) === minor(mainVersion) ? "check" : "problem",
			code: "firmwareMismatch",
			board: r.address,
			seen: v.line,
			params: { board: v.value, main: mainVersion },
		});
	}
	return out;
}

export function allFindings(decoded: Decoded): Array<Finding> {
	const out = [...decoded.reports.flatMap(findingsFor), ...crossBoardFindings(decoded.reports)];
	return out.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
}

export function countByLevel(findings: Array<Finding>): Record<Level, number> {
	const c: Record<Level, number> = { problem: 0, check: 0, normal: 0, info: 0 };
	for (const f of findings) c[f.level]++;
	return c;
}
