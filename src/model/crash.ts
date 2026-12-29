/**
 * Decode the crash record of the last software reset. Pure.
 *
 * Written by `SoftwareResetData::Populate`, printed by `PrintPart1`/`PrintPart2` (Hardware/SoftwareReset.cpp in RRF and
 * Duet3Expansion). Which stack pointer is saved depends on the handler (Hardware/ExceptionHandlers.cpp):
 * - processor faults and watchdogs save the exception frame: r0 r1 r2 r3 r12 lr pc xPSR;
 * - `vAssertCalled` pushes line number, file name pointer, call address;
 * - the others save the plain stack, so only possible return addresses can be picked out.
 * Function names need the .map/.elf file of that exact build, which is not in M122.
 */
export const CRASH_REASONS = [
	"NMI", "HardFault", "StuckInSpinLoop", "WatchdogTimeout", "UsageFault", "OtherFault", "StackOverflow", "AssertionFailed", "HeatTaskStuck",
	"MemoryProtectionFault", "TerminateCalled", "PureOrDeletedVirtualFunctionCalled", "OutOfMemory",
] as const;
/** `ResetReasonHasExceptionFrame` (SoftwareReset.h). */
const HAS_FRAME = new Set(["NMI", "HardFault", "StuckInSpinLoop", "WatchdogTimeout", "UsageFault", "OtherFault", "HeatTaskStuck", "MemoryProtectionFault"]);

/** CFSR bits with the words RRF prints for them. */
export const FAULT_FLAGS: Array<[bit: number, name: string]> = [
	[25, "zeroDiv"], [24, "unaligned"], [18, "invPC"], [17, "invState"], [16, "undefInstr"], [15, "bfarValid"], [12, "stkErr"], [11, "unstkErr"],
	[10, "imprec"], [9, "precise"], [8, "ibus"], [7, "mmarValid"], [4, "mstkErr"], [3, "munstkErr"], [1, "daccViol"], [0, "iaccViol"],
];
/** `NamedEnum(Module, ...)` in RepRapFirmware.h; others get a general text. */
export const CRASH_MODULES = ["Platform", "Network", "Webserver", "Gcodes", "Move", "Heat", "Storage", "Expansion", "CAN", "SbcInterface", "FilamentSensors", "none"];
export const ADDRESS_AREAS = ["null", "code", "ram", "peripheral", "system", "other"] as const;

export interface Crash {
	reason: string;
	/** Asked for with a test command (`Platform::WasDeliberateError`). */
	deliberate: boolean;
	/** The reason was saved but the registers were not: everything else in the record is meaningless. */
	partial: boolean;
	module?: string;
	task?: string;
	flags: Array<string>;
	/** The address that could not be used, only when the processor says it is valid. */
	badAddress?: { address: string; area: (typeof ADDRESS_AREAS)[number] };
	usbFull: boolean;
	auxFull: boolean;
	stack?: { state: "ok" | "overflow"; freeWords: number | null };
	/** Where the code was. `interrupt` is the exception number when an interrupt handler was running. */
	frame?: { pc: string; lr: string; interrupt: number };
	assert?: { line: number; from: string };
	/** Further words on the stack that look like return addresses, nearest first. */
	callers: Array<string>;
	/** Lines of the report it came from. */
	lines: Array<string>;
}

const hex = (v: number) => `0x${(v >>> 0).toString(16).padStart(8, "0")}`;
const ALL_ONES = 0xffffffff;

function area(address: number): (typeof ADDRESS_AREAS)[number] {
	if (address < 0x100) return "null";
	if (address < 0x20000000) return "code";
	if (address < 0x40000000) return "ram";
	if (address < 0x60000000) return "peripheral";
	return address >= 0xe0000000 ? "system" : "other";
}

/** Thumb code addresses on the stack are odd; keep those within 2 MB of an address known to be code. */
function returnAddresses(words: Array<number>, near: number): Array<string> {
	const found = words.filter((w) => (w & 1) === 1 && w > 0x2000 && w < 0x20000000 && Math.abs(w - near) < 0x200000).map((w) => hex(w - 1));
	return [...new Set(found)];
}

export function decodeCrash(lines: Array<string>): Crash | null {
	const at = lines.findIndex((l) => /^Last software reset .*reason: /.test(l));
	if (at < 0) return null;
	const head = lines[at].match(/reason: (deliberate )?(\w+)([^,]*)(?:, (\w+) spinning)?/);
	if (!head || head[2] === "User" || head[2] === "Erase") return null;
	const near = lines.slice(at + 1, at + 6);
	const regs = near.find((l) => l.startsWith("Software reset code "));
	const dump = near.find((l) => /^Stack:( [0-9a-f]{8})+/i.test(l));
	const reg = (name: string) => {
		const m = regs?.match(new RegExp(`\\b${name} 0x([0-9a-f]+)`, "i"));
		return m ? parseInt(m[1], 16) : undefined;
	};
	const code = reg("code") ?? 0;
	const cfsr = reg("CFSR");
	const partial = reg("SP") === ALL_ONES && (cfsr === undefined || cfsr === ALL_ONES);
	const module = head[4] === "numModules" ? "none" : head[4];
	const crash: Crash = {
		reason: head[2], deliberate: !!head[1], partial, ...(module ? { module } : {}), flags: [],
		usbFull: (code & 0x4000) !== 0, auxFull: (code & 0x0800) !== 0, callers: [], lines: [lines[at], regs, dump].filter((l): l is string => !!l),
	};
	if (partial) return crash;

	const task = regs?.match(/ Task (\S+) Freestk (\d+) (ok|bad marker|n\/a)/);
	if (task) {
		if (task[1] !== "none") crash.task = task[1];
		const free = Number(task[2]);
		// The figure is unsigned: below the limit it wraps to a huge number.
		if (task[3] !== "n/a") crash.stack = free >= 0x20000000 || task[3] === "bad marker" ? { state: "overflow", freeWords: free >= 0x20000000 ? null : free } : { state: "ok", freeWords: free };
	}
	crash.flags = cfsr !== undefined ? FAULT_FLAGS.filter(([bit]) => (cfsr >>> bit) & 1).map(([, name]) => name) : FAULT_FLAGS.map(([, name]) => name).filter((n) => head[3].split(" ").includes(n));
	const bad = reg("BFAR");
	// On a memory protection fault the same field holds the MMFAR.
	if (bad !== undefined && crash.flags.includes(crash.reason === "MemoryProtectionFault" ? "mmarValid" : "bfarValid")) crash.badAddress = { address: hex(bad), area: area(bad) };

	const words = dump ? dump.slice(6).trim().split(/\s+/).map((w) => parseInt(w, 16)) : [];
	if (HAS_FRAME.has(crash.reason) && words.length >= 8) {
		const [lr, pc, xpsr] = [words[5], words[6], words[7]];
		// Cortex-M always runs with the Thumb bit set; without it this is not an exception frame.
		if ((xpsr >>> 24) & 1) {
			crash.frame = { pc: hex(pc), lr: hex(lr & ~1), interrupt: xpsr & 0x1ff };
			crash.callers = returnAddresses(words.slice(8), pc).filter((a) => a !== crash.frame!.lr && a !== crash.frame!.pc);
		}
	} else if (crash.reason === "AssertionFailed" && words.length >= 3 && words[0] < 100000 && (words[2] & 1) === 1) {
		crash.assert = { line: words[0], from: hex(words[2] - 1) };
		crash.callers = returnAddresses(words.slice(3), words[2]).filter((a) => a !== crash.assert!.from);
	}
	return crash;
}

export interface CrashRow { label: string; value: string; text: string; params?: Record<string, string | number> }

/** What to show, in reading order. `label` and `text` are i18n keys. */
export function crashRows(c: Crash): Array<CrashRow> {
	const rows: Array<CrashRow> = [];
	const known = (CRASH_REASONS as readonly string[]).includes(c.reason) ? c.reason : "other";
	const add = (label: string, value: string, text: string, params?: CrashRow["params"]) => rows.push({ label: `crash.labels.${label}`, value, text: `crash.${text}`, ...(params ? { params } : {}) });
	add("reason", c.reason, `reasons.${known}`);
	if (c.deliberate) add("test", "deliberate", "deliberate");
	if (c.partial) add("record", "ffffffff", "partial");
	for (const f of c.flags) add("detail", f, `flags.${f}`);
	if (c.badAddress) add("address", c.badAddress.address, `areas.${c.badAddress.area}`);
	if (c.task) add("task", c.task, "task");
	if (c.module) add("module", c.module, `modules.${CRASH_MODULES.includes(c.module) ? c.module : "other"}`);
	if (c.usbFull) add("output", "USB", "usbFull");
	if (c.auxFull) add("output", "Aux", "auxFull");
	if (c.stack) add("stack", c.stack.freeWords === null ? "< 0" : String(c.stack.freeWords), c.stack.state === "ok" ? "stackOk" : "stackOverflow");
	if (c.assert) {
		add("assertLine", String(c.assert.line), "assertLine");
		add("calledFrom", c.assert.from, "assertFrom");
	}
	if (c.frame) {
		add("pc", c.frame.pc, "pc");
		add("calledFrom", c.frame.lr, "lr");
		if (c.frame.interrupt) add("interrupt", String(c.frame.interrupt), "interrupt");
	}
	if (c.callers.length) add("callers", c.callers.join(" "), "callers");
	return rows;
}
