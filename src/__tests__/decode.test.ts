import { describe, expect, it } from "vitest";

import { cleanLine } from "../model/clean";
import { allFindings, countByLevel, crashAge } from "../model/findings";
import { decode } from "../model/parse";
import { KRAKEN_371, SB2040_371 } from "./fixtures/kraken";
import { MINI5PLUS_371 } from "./fixtures/mini5plus";
import { DUET2_WIFI, EXPANSION_TOOL, FAULTY, MB6HC_SBC, MB6HC_STANDALONE, MINI, STM32 } from "./fixtures/samples";

const codes = (text: string) => allFindings(decode(text)).map((f) => f.code);
const serious = (text: string) => allFindings(decode(text)).filter((f) => f.level === "problem" || f.level === "check");

describe("healthy synthetic reports", () => {
	it.each([
		["MB6HC standalone", MB6HC_STANDALONE],
		["MB6HC SBC", MB6HC_SBC],
		["Duet 2 WiFi", DUET2_WIFI],
		["Mini 5+", MINI],
		["toolboard", EXPANSION_TOOL],
		["STM32", STM32],
		["mainboard and toolboard", `${MB6HC_STANDALONE}\n${EXPANSION_TOOL}`],
	])("%s is complete with no problems or warnings", (_name, text) => {
		expect(decode(text).reports.flatMap((r) => r.missing)).toEqual([]);
		expect(serious(text).map((f) => `${f.code}: ${f.seen}`)).toEqual([]);
	});

	it("extracts typed facts", () => {
		const f = decode(MB6HC_STANDALONE).reports[0].facts;
		expect(f.firmwareVersion?.value).toBe("3.6.0");
		expect(f.mode).toBe("standalone");
		expect(f.uptime?.value).toBe(3723);
		expect(f.vin).toMatchObject({ min: 24, cur: 24.2, max: 24.4 });
		expect(f.neverUsedRam?.value).toBe(112060);
		expect(f.tasks.find((t) => t.name === "Move")?.freeStack).toBe(240);
		expect(f.drivers).toHaveLength(6);
		expect(f.sdRetries?.value).toBe(0);
	});

	it("reads expansion values with degree signs", () => {
		const f = decode(EXPANSION_TOOL).reports[0].facts;
		expect(f.mcuTemp).toMatchObject({ min: 35, max: 36.5 });
		expect(f.boardName).toBe("TOOL1LC");
		expect(decode(EXPANSION_TOOL).reports[0].address).toBe(121);
	});

	it("reads the STM32 board name and older Duet 2 counters", () => {
		expect(decode(STM32).reports[0].facts.boardName).toBe("BTT Octopus Pro");
		expect(decode(DUET2_WIFI).reports[0].facts.underruns?.value).toBe(0);
	});
});

describe("lines seen in reports posted on the Duet3D forum", () => {
	it("does not warn about CAN on a machine with no other board", () => {
		const text = MB6HC_STANDALONE.replace(/Messages queued .*/, "Messages queued 911, received 0, lost 0, ignored 0, errs 909061, boc 0")
			.replace(/Tx timeouts .*/, "Tx timeouts 0,0,910,0,0,0 last cancelled message type 30 dest 127");
		expect(text).toContain("errs 909061");
		expect(serious(text)).toEqual([]);
		expect(codes(text)).toContain("canSilent");
	});

	it("reads the driver counters of newer expansion firmware", () => {
		const d = decode("Diagnostics for board 20:\nDriver 0: pos 1842043, 800.0 steps/mm, ok, SG min 0, read errors 92, write errors 1, ifcnt 196, reads 58739, writes 31, timeouts 5237, DMA errors 0, CC errors 2, failedOp 0x6f");
		expect(d.reports[0].facts.drivers[0].commsErrors).toEqual({ "read errors": 92, "write errors": 1, timeouts: 5237, "chopper config errors": 2 });
	});
});

describe("real STM32 machine with an RP2040 toolboard", () => {
	const both = `${KRAKEN_371}\n${SB2040_371}`;
	it("is complete and healthy", () => {
		const d = decode(both);
		expect(d.reports.map((r) => [r.address, r.missing])).toEqual([[null, []], [124, []]]);
		expect(serious(both).map((f) => `${f.code}: ${f.seen}`)).toEqual([]);
		expect(d.reports[1].facts).toMatchObject({ boardName: "SB2040PROMAX3", firmwareVersion: { value: "3.7.1" } });
		expect(d.reports[0].facts.drivers.every((x) => x.status.join() === "standstill")).toBe(true);
	});

	it("still sees faults next to the driver type", () => {
		expect(codes(KRAKEN_371.replace("Driver 3: standstill 5160", "Driver 3: standstill, phase B short to ground 5160"))).toContain("driverShort");
		expect(codes(KRAKEN_371.replace("reads 26072, writes 17", "reads 26072, writes 17, write errors 4"))).toContain("driverComms");
	});

	it("still reports a real version difference", () => {
		expect(codes(both.replace("firmware version 3.7.1 ", "firmware version 3.7.0 "))).toContain("firmwareMismatch");
	});
});

describe("real Duet 3 Mini 5+ with nothing on the CAN bus", () => {
	it("is complete and healthy", () => {
		expect(decode(MINI5PLUS_371).reports.flatMap((r) => r.missing)).toEqual([]);
		expect(serious(MINI5PLUS_371).map((f) => `${f.code}: ${f.seen}`)).toEqual([]);
		expect(codes(MINI5PLUS_371)).toContain("canSilent");
	});
});

describe("supply voltage range", () => {
	it.each([
		["3.1", "24.0", "45.0", "vinSwing"], ["18.0", "24.0", "24.1", "vinSwing"], ["23.9", "24.0", "30.0", "vinSwing"],
		["23.9", "26.1", "26.2", "vinInfo"], ["20.0", "24.0", "28.0", "vinInfo"],
	])("min %s, now %s, max %s gives %s", (min, cur, max, code) => {
		const found = codes(`Diagnostics for board 20:\nVIN voltage: min ${min}, current ${cur}, max ${max}`).filter((c) => c.startsWith("vin"));
		expect(found).toEqual([code]);
	});

	it("does not repeat a missing supply", () => {
		const found = codes(MB6HC_STANDALONE.replace(/Supply voltage: .*/, "Supply voltage: min 0.1, current 0.2, max 24.0, under voltage events: 0, over voltage events: 0, power good: no"));
		expect(found).toContain("powerNotGood");
		expect(found).not.toContain("vinSwing");
	});
});

describe("driver counters", () => {
	it.each([["0", "1", false], ["0", "2", true], ["1", "1", true]])("read %s write %s warns: %s", (r, w, warns) => {
		const text = `Diagnostics for board 20:\nDriver 0: pos 0, 80.0 steps/mm, ok, SG min 0, read errors ${r}, write errors ${w}, ifcnt 9, reads 9, writes 9, timeouts 0, DMA errors 0`;
		expect(codes(text).includes("driverComms")).toBe(warns);
	});
});

describe("faults", () => {
	it("raises each one", () => {
		const found = codes(FAULTY);
		for (const code of [
			"resetWatchdog", "crashReset", "errorStatus", "configError", "vinUnder", "vinOver", "powerNotGood", "ramLow",
			"stackExhausted", "outputBuffersFull", "sdRetries", "hiccups", "driverShort", "driverTempWarning", "driverOpenLoad",
			"driverOverTemp", "driverOpenLoadStandstill", "driverComms", "lookaheadErrors", "underruns", "canLost", "canErrors",
			"canBusOff", "canTimeouts",
		]) expect(found, code).toContain(code);
	});

	it("keeps the raw line and ages the crash", () => {
		const findings = allFindings(decode(FAULTY));
		expect(findings.find((f) => f.code === "driverShort")?.seen).toContain("phase A short to ground");
		expect(findings[0].level).toBe("problem");
		expect(findings.find((f) => f.code === "crashReset")).toMatchObject({ level: "problem", params: { reason: "StuckInSpinLoop", age: "1 h" } });
		expect(crashAge(decode(MB6HC_STANDALONE).reports[0].facts)).toBeGreaterThan(86400);
	});

	it("flags firmware mismatch", () => {
		const text = `${MB6HC_STANDALONE}\n${EXPANSION_TOOL.replace("firmware version 3.6.0", "firmware version 3.5.4")}`;
		const f = allFindings(decode(text)).find((x) => x.code === "firmwareMismatch");
		expect(f).toMatchObject({ level: "problem", board: 121 });
	});

	it("flags SBC, Wi-Fi, filament and CAN reply faults", () => {
		const sbc = MB6HC_SBC.replace("SPI underruns 0, overruns 0", "SPI underruns 2, overruns 0");
		expect(codes(sbc)).toContain("sbcErrors");
		expect(codes(DUET2_WIFI.replace("reconnections 0", "reconnections 3"))).toContain("wifiReconnects");
		const fil = MB6HC_STANDALONE.replace("=== CAN ===", "=== Filament sensors ===\nDriver 0: no data received, errs: frame 1 parity 0 ovrun 0 pol 0 ovdue 0\n=== CAN ===");
		expect(codes(fil)).toEqual(expect.arrayContaining(["filamentErrors", "filamentNoData"]));
		expect(decode(fil).reports[0].facts.drivers).toHaveLength(6);
		expect(codes(`${MB6HC_STANDALONE}\nError: M122: Timed out awaiting response from board 1 to request type 2`)).toContain("canReplyTimeout");
	});

	it("never calls a truncated report complete", () => {
		for (const cut of [MB6HC_STANDALONE, DUET2_WIFI, EXPANSION_TOOL, MB6HC_SBC]) {
			const lines = cut.split("\n");
			const half = lines.slice(0, Math.floor(lines.length * 0.6)).join("\n");
			expect(decode(half).reports[0].missing.length).toBeGreaterThan(0);
			expect(codes(half)).toContain("incomplete");
		}
	});
});

describe("paste handling", () => {
	it("strips forum, console and terminal prefixes", () => {
		expect(cleanLine("> > === Move ===")).toBe("=== Move ===");
		expect(cleanLine("10:21:33 PM Error status: 0x00")).toBe("Error status: 0x00");
		expect(cleanLine("29/12/2026, 10:00:00 M122: === Diagnostics ===")).toBe("=== Diagnostics ===");
		expect(cleanLine("Recv: Error status: 0x00")).toBe("Error status: 0x00");
		expect(cleanLine("[code]")).toBe("");
	});

	it("decodes a quoted, timestamped paste of several boards like the original", () => {
		const mangled = ["Here is my M122:", "```", ...`${MB6HC_STANDALONE}\n${EXPANSION_TOOL}`.split("\n").map((l) => `> 12:00:00 ${l}`), "```"].join("\r\n");
		const d = decode(mangled);
		expect(d.reports.map((r) => r.address)).toEqual([null, 121]);
		expect(d.reports.flatMap((r) => r.missing)).toEqual([]);
		expect(countByLevel(allFindings(d)).problem).toBe(0);
		expect(d.preamble).toContain("Here is my M122:");
	});

	it("keeps unknown lines and unrecognised text", () => {
		const d = decode(MB6HC_STANDALONE.replace("=== Heat ===", "Some new line 42\n=== Heat ==="));
		expect(d.reports[0].raw).toContain("Some new line 42");
		expect(decode("hello\nworld")).toEqual({ reports: [], preamble: "hello\nworld" });
	});

	it("marks a paste that starts mid-report as incomplete", () => {
		const d = decode(MB6HC_STANDALONE.split("\n").slice(5).join("\n"));
		expect(d.reports[0].kind).toBe("unknown");
		expect(d.reports[0].missing.length).toBeGreaterThan(0);
	});
});

describe("fuzz", () => {
	let seed = 12345;
	const rand = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
	const source = [MB6HC_STANDALONE, MB6HC_SBC, DUET2_WIFI, STM32, EXPANSION_TOOL, FAULTY].join("\n").split("\n");

	it("never throws on truncated, shuffled and corrupted input", () => {
		for (let i = 0; i < 400; i++) {
			const lines = source.slice(rand(source.length), rand(source.length) + 100);
			for (let j = lines.length - 1; j > 0; j--) { const k = rand(j + 1); [lines[j], lines[k]] = [lines[k], lines[j]]; }
			let text = lines.map((l) => (rand(4) === 0 ? l.slice(rand(l.length + 1)) : l)).join(rand(5) === 0 ? " " : "\n");
			if (rand(3) === 0) text = text.slice(0, rand(text.length + 1));
			if (rand(5) === 0) text += "\u0000```[code]>>> (((( Driver 99999999999999999999: ,,,";
			expect(() => allFindings(decode(text))).not.toThrow();
		}
		for (const junk of ["", "\n\n", "(".repeat(20000), "Driver 0: ".repeat(2000)]) expect(() => allFindings(decode(junk))).not.toThrow();
	});
});
