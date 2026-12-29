/** Build the forum post (Markdown) and the JSON bundle. Pure; the caller supplies the translator. */
import { EXPORT_SCHEMA } from "./constants";
import { crashRows } from "./crash";
import { allFindings, countByLevel, type Finding, LEVEL_ORDER } from "./findings";
import type { Decoded } from "./parse";
import { redact } from "./redact";

export type Translate = (key: string, named?: Record<string, unknown>) => string;

export interface ExportOptions {
	note?: string;
	redactPrivate: boolean;
	/** Extra private strings from the object model. */
	sensitive?: Array<string>;
}

/** A fence longer than any run of backticks in the content, so it cannot be closed early. */
export function fence(content: string): string {
	const longest = Math.max(0, ...(content.match(/`+/g) ?? []).map((s) => s.length));
	const ticks = "`".repeat(Math.max(3, longest + 1));
	return `${ticks}\n${content}\n${ticks}`;
}

export function boardLabel(address: number | null, t: Translate): string {
	return address === null ? t("board.main") : t("board.can", { address });
}

function findingLine(f: Finding, t: Translate): string {
	return `- **${boardLabel(f.board, t)}**: ${t(`findings.${f.code}.title`, f.params)} - ${t(`findings.${f.code}.means`, f.params)}`;
}

export function toMarkdown(decoded: Decoded, t: Translate, opts: ExportOptions): string {
	const findings = allFindings(decoded);
	const counts = countByLevel(findings);
	const out: Array<string> = [`## ${t("export.heading")}`, ""];
	if (opts.note?.trim()) out.push(opts.note.trim(), "");
	for (const r of decoded.reports) {
		const f = r.facts;
		out.push(`- ${boardLabel(r.address, t)}: ${f.electronics ?? f.boardName ?? "?"}, ${f.firmwareVersion?.value ?? "?"}${f.mode ? ` (${f.mode})` : ""}`);
	}
	out.push("", `### ${t("export.findings")}`, "", LEVEL_ORDER.map((l) => `${t(`levels.${l}`)}: ${counts[l]}`).join(", "), "");
	for (const level of ["problem", "check"] as const) {
		const at = findings.filter((f) => f.level === level);
		if (at.length) out.push(`#### ${t(`levels.${level}`)}`, "", ...at.map((f) => findingLine(f, t)), "");
	}
	for (const r of decoded.reports) {
		const c = r.facts.crash;
		if (c) out.push(`### ${t("crash.title")}: ${boardLabel(r.address, t)}`, "", ...crashRows(c).map((x) => `- ${t(x.label)} \`${x.value}\`: ${t(x.text, x.params)}`), "");
	}
	out.push(`### ${t("export.raw")}`, "");
	for (const r of decoded.reports) out.push(fence(r.raw), "");
	if (decoded.preamble) out.push(`### ${t("export.other")}`, "", fence(decoded.preamble), "");
	const text = out.join("\n");
	return opts.redactPrivate ? redact(text, opts.sensitive) : text;
}

export function toBundle(decoded: Decoded, opts: ExportOptions, now = new Date()): string {
	const bundle = {
		schema: EXPORT_SCHEMA,
		version: 1,
		created: now.toISOString(),
		redacted: opts.redactPrivate,
		note: opts.note ?? "",
		findings: allFindings(decoded),
		reports: decoded.reports.map((r) => ({ kind: r.kind, address: r.address, missing: r.missing, raw: r.raw })),
		other: decoded.preamble,
	};
	// Redact each string rather than the serialised JSON, which a replacement could break.
	const clean = (v: unknown) => (typeof v === "string" && opts.redactPrivate ? redact(v, opts.sensitive) : v);
	return JSON.stringify(bundle, (_k, v) => clean(v), 2);
}
