import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import en from "../i18n/en.json";
import { COMPARE_FIELDS } from "../model/compare";
import { LINE_RULES, SECTION_KEYS, TASK_NAMES } from "../model/explain";
import { ADDRESS_AREAS, CRASH_MODULES, CRASH_REASONS, FAULT_FLAGS } from "../model/crash";
import { FINDING_CODES, LEVEL_ORDER } from "../model/findings";

const lookup = (key: string) => key.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], en);

function sources(dir: string): Array<string> {
	return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
		const path = join(dir, e.name);
		if (e.isDirectory()) return e.name === "__tests__" ? [] : sources(path);
		return /\.(ts|vue)$/.test(e.name) ? [path] : [];
	});
}

describe("i18n", () => {
	it("has every literal key used in the source", () => {
		const keys = new Set<string>();
		for (const file of sources(join(__dirname, ".."))) {
			const code = readFileSync(file, "utf8");
			// updateCheck.ts has its own helper that adds the "updates." prefix.
			const prefix = file.endsWith("updateCheck.ts") ? "updates." : "";
			for (const m of code.matchAll(/(?<![\w.])t\("([\w.]+)"/g)) keys.add(prefix + m[1]);
			for (const m of code.matchAll(/["']plugins\.diagnosticsDecoder\.([\w.]+)["']/g)) keys.add(m[1]);
			for (const m of code.matchAll(/t\(\(.*?\) \? "([\w.]+)" : "([\w.]+)"\)/g)) { keys.add(m[1]); keys.add(m[2]); }
		}
		expect(keys.size).toBeGreaterThan(40);
		expect([...keys].filter((k) => typeof lookup(k) !== "string")).toEqual([]);
	});

	it("has every key built at run time", () => {
		const keys = [
			...FINDING_CODES.flatMap((c) => ["title", "means", "try"].map((p) => `findings.${c}.${p}`)),
			...LINE_RULES.flatMap((r) => ["what", ...(r.parts ?? []).map(([name]) => name)].map((p) => `lines.${r.key}.${p}`)),
			...[...TASK_NAMES, "other"].map((n) => `tasks.${n}`),
			...SECTION_KEYS.map((n) => `lineSections.${n}`),
			...[...CRASH_REASONS, "other"].map((r) => `crash.reasons.${r}`),
			...FAULT_FLAGS.map(([, f]) => `crash.flags.${f}`),
			...ADDRESS_AREAS.map((a) => `crash.areas.${a}`),
			...[...CRASH_MODULES, "other"].map((m) => `crash.modules.${m}`),
			...LEVEL_ORDER.map((l) => `levels.${l}`),
			...COMPARE_FIELDS.map((f) => `compare.fields.${f.key}`),
			...["before", "after"].map((s) => `compare.only.${s}`),
			...["timeout", "noReply", "badReply", "sendFailed"].map((s) => `capture.errors.${s}`),
			...["corrupt", "newer", "unreadable"].map((s) => `snapshots.problem.${s}`),
			...["listFailed", "saveFailed", "deleteFailed"].map((s) => `snapshots.${s}`),
			...["capture", "paste", "snapshot"].map((s) => `export.source.${s}`),
		];
		expect(keys.filter((k) => typeof lookup(k) !== "string")).toEqual([]);
	});

	it("registers no dynamic import and no v-html", () => {
		for (const file of sources(join(__dirname, ".."))) expect(readFileSync(file, "utf8"), file).not.toMatch(/\bimport\(|v-html/);
	});
});
