import { describe, expect, it } from "vitest";

import en from "../i18n/en.json";
import { crashRows, decodeCrash } from "../model/crash";
import { explainLine } from "../model/explain";
import { toMarkdown } from "../model/exporter";
import { allFindings } from "../model/findings";
import { decode } from "../model/parse";
import { KRAKEN_371 } from "./fixtures/kraken";
import { MB6HC_STANDALONE } from "./fixtures/samples";

const text = (key: string) => key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);
/** From a real SAMC21 toolboard report. */
const REAL_M0 = [
	"Last software reset at 2024-06-21 18:18, reason: HardFault, available RAM 2624, slot 0",
	"Software reset code 0x0060 ICSR 0x00000003 SP 0x200024f8 Task MAIN Freestk 767 ok",
	"Stack: ffffe3ff 00000000 00000000 00000096 00800000 0001d99d 00016984 a1000000 00000000 000000ff 4b000000 0001d99d a5a5a5a5 4b001c01 20002584 20004f10 00000000 00012663 00012645 20004f10 00000001 00000000 20002ce0 0001120f 00000000 00000000 a5a5a5a5",
];
/** From a real mainboard report: the reason was saved, the rest of the record was not. */
const REAL_PARTIAL = [
	"Last software reset at 2106-02-07 06:28, reason: HardFault zeroDiv unaligned invPC invState undefInstr bfarValid stkErr unstkErr imprec precise ibus, numModules spinning, available RAM 251644, slot 2",
	"Software reset code 0x4073 HFSR 0xffffffff CFSR 0xffffffff ICSR 0xffffffff BFAR 0xffffffff SP 0xffffffff Task \ufffd\ufffd\ufffd\ufffd Freestk 4294967295 ok",
	`Stack:${" ffffffff".repeat(27)}`,
];
/** Built from the firmware format strings. */
const record = (reason: string, regs: string, stack: string) => [`Last software reset at 2026-12-01 10:00, reason: ${reason}, Gcodes spinning, available RAM 5000, slot 0`, `Software reset code ${regs}`, `Stack: ${stack}`];
const into = (lines: Array<string>) => MB6HC_STANDALONE.replace(/Last software reset at .*\nSoftware reset code .*/, () => lines.join("\n"));

describe("crash record", () => {
	it("ignores resets that were requested", () => {
		expect(decodeCrash(KRAKEN_371.split("\n"))).toBeNull();
		expect(decode(MB6HC_STANDALONE).reports[0].facts.crash).toBeUndefined();
	});

	it("decodes a real Cortex-M0 hard fault", () => {
		expect(decodeCrash(REAL_M0)).toMatchObject({
			reason: "HardFault", partial: false, task: "MAIN", flags: [], stack: { state: "ok", freeWords: 767 },
			frame: { pc: "0x00016984", lr: "0x0001d99c", interrupt: 0 }, callers: ["0x00012662", "0x00012644", "0x0001120e"],
		});
	});

	it("does not decode a record whose details were never saved", () => {
		expect(decodeCrash(REAL_PARTIAL)).toMatchObject({ reason: "HardFault", partial: true, flags: [], callers: [] });
		const found = allFindings(decode(into(REAL_PARTIAL))).filter((f) => f.code.startsWith("crash"));
		expect(found.map((f) => [f.code, f.level])).toEqual([["crashPartial", "check"]]);
	});

	it("decodes fault flags, the bad address and an interrupt", () => {
		const c = decodeCrash(record("HardFault bfarValid precise", "0x4063 HFSR 0x40000000 CFSR 0x00008200 ICSR 0x00000803 BFAR 0x0000001c SP 0x2040a000 Task NETW Freestk 120 ok",
			"00000000 00000001 00000002 00000003 0000000c 0046a0bd 0046b0c2 61000036 00000000 00412345 20401235 a5a5a5a5"));
		expect(c).toMatchObject({ flags: ["bfarValid", "precise"], badAddress: { address: "0x0000001c", area: "null" }, module: "Gcodes", task: "NETW", usbFull: true, auxFull: false, frame: { pc: "0x0046b0c2", lr: "0x0046a0bc", interrupt: 0x36 }, callers: ["0x00412344"] });
	});

	it("does not trust an address the processor did not mark as valid", () => {
		expect(decodeCrash(record("HardFault imprec", "0x0063 HFSR 0x40000000 CFSR 0x00000400 ICSR 0x00000803 BFAR 0xe000ed38 SP 0x2040a000 Task MAIN Freestk 120 ok", "00000000 00000000"))?.badAddress).toBeUndefined();
	});

	it("reads the source line of a failed assertion, and spots a stack overflow", () => {
		const c = decodeCrash(record("AssertionFailed", "0x0123 HFSR 0x00000000 CFSR 0x00000000 ICSR 0x00000000 BFAR 0x00000000 SP 0x2040a000 Task HEAT Freestk 1073741800 bad marker", "000004d2 00480000 0046a0bd 00461235 00000000"));
		expect(c).toMatchObject({ assert: { line: 1234, from: "0x0046a0bc" }, callers: ["0x00461234"], stack: { state: "overflow", freeWords: null } });
		expect(c?.frame).toBeUndefined();
	});

	it("treats a test crash as normal", () => {
		const d = decode(into(record("deliberate HardFault zeroDiv", "0x8063 HFSR 0x40000000 CFSR 0x02000000 ICSR 0x00000803 BFAR 0x00000000 SP 0x2040a000 Task MAIN Freestk 120 ok", "00000000 00000000")));
		expect(allFindings(d).filter((f) => f.code.startsWith("crash")).map((f) => [f.code, f.level])).toEqual([["crashTest", "normal"]]);
	});

	it("explains the short register list of SAMC21 boards", () => {
		expect(explainLine(REAL_M0[1], "")?.parts.map((p) => p.text)).toContain("ICSR 0x00000003 SP 0x200024f8");
	});

	it("has words for every row and puts them in the export", () => {
		for (const r of [REAL_M0, REAL_PARTIAL].flatMap((l) => crashRows(decodeCrash(l)!))) for (const key of [r.label, r.text]) expect(typeof text(key), key).toBe("string");
		const md = toMarkdown(decode(into(REAL_M0)), (k) => String(text(k) ?? k), { redactPrivate: true });
		expect(md).toContain("### Crash details");
		expect(md).toContain("- Stopped at `0x00016984`");
	});
});
