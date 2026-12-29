import { describe, expect, it } from "vitest";

import { explainLine, sectionKey } from "../model/explain";
import { allFindings } from "../model/findings";
import { decode } from "../model/parse";
import { KRAKEN_371, SB2040_371 } from "./fixtures/kraken";
import { MINI5PLUS_371 } from "./fixtures/mini5plus";
import * as samples from "./fixtures/samples";

const texts = [KRAKEN_371, SB2040_371, MINI5PLUS_371, ...Object.values(samples).filter((v): v is string => typeof v === "string")];
const lines = (text: string) => decode(text).reports.flatMap((r) => r.sections.flatMap((s) => s.lines.filter((l) => l.text).map((l) => ({ section: s.name, text: l.text }))));
const parts = (text: string, section = "") => explainLine(text, section)?.parts.map((p) => `${p.textKey.split(".").pop()}=${p.text}`);

describe("line by line", () => {
	it("explains every line of the real reports and every section", () => {
		const real = [KRAKEN_371, SB2040_371, MINI5PLUS_371].flatMap(lines);
		expect(real.length).toBeGreaterThan(150);
		expect(real.filter((l) => !explainLine(l.text, l.section)).map((l) => l.text)).toEqual([]);
		expect(texts.flatMap(lines).filter((l) => l.section && !sectionKey(l.section)).map((l) => l.section)).toEqual([]);
	});

	it("splits a driver line without mixing up similar counters", () => {
		expect(parts("Driver 0: standstill, SG min 0, r/w errs 0/1, ifcnt 22, reads/writes 3548/10, timeouts 0, DMA errs 0, CC errs 0", "Move")).toEqual(
			["standstill=standstill", "sg=SG min 0", "rwErrors=r/w errs 0/1", "ifcnt=ifcnt 22", "reads=reads/writes 3548/10", "timeouts=timeouts 0", "dma=DMA errs 0", "cc=CC errs 0"]);
		expect(parts("Driver 0: pos 0, 606.6 steps/mm, standstill, SG min 0, temp 36.8°C, read errors 0, write errors 1, ifcnt 13, reads 5832, writes 0, timeouts 0, DMA errors 0")).toEqual(
			["pos=pos 0", "steps=606.6 steps/mm", "standstill=standstill", "sg=SG min 0", "temp=temp 36.8°C", "readErrors=read errors 0", "writeErrors=write errors 1", "ifcnt=ifcnt 13", "reads=reads 5832, writes 0", "timeouts=timeouts 0", "dma=DMA errors 0"]);
	});

	it("never cuts a piece out of the middle of a word", () => {
		const bad = texts.flatMap(lines).flatMap((l) => (explainLine(l.text, l.section)?.parts ?? []).filter((p) => {
			const at = l.text.indexOf(p.text);
			return !new RegExp("(?:^|[^A-Za-z0-9.])" + p.text.replace(/[^\w\s]/g, "\\$&")).test(l.text) || at < 0;
		}).map((p) => p.text + " <- " + l.text));
		expect(bad).toEqual([]);
		expect(parts("Driver 3: standstill, SG min 0, mspos 8, reads 5, writes 2 timeouts 0")).not.toContain("pos=pos 8");
	});

	it("tells filament sensors and motor drivers apart", () => {
		expect(explainLine("Driver 0: ok", "Filament sensors")?.key).toBe("filamentSwitch");
		expect(explainLine("Driver 0: ok", "Platform")?.key).toBe("driver");
	});

	it("explains each task and falls back for unknown ones", () => {
		expect(explainLine("Tasks: HEAT(3,nWait 6,0.0%,348) NEWTASK(1,ready,1.0%,20), total 100.0%")?.parts.map((p) => p.textKey)).toEqual(["tasks.HEAT", "tasks.other"]);
	});

	it("admits when it does not know a line", () => {
		expect(explainLine("Flux capacitor: 88")).toBeNull();
	});

	it("can place every Problem and Worth checking finding on its line", () => {
		for (const text of texts) {
			const known = new Set(lines(text).map((l) => l.text));
			for (const f of allFindings(decode(text))) if (f.level === "problem" || f.level === "check") expect(f.seen === "" || known.has(f.seen), `${f.code}: ${f.seen}`).toBe(true);
		}
	});
});
