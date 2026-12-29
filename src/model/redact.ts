/** Remove things that identify a machine before sharing. Applied to the whole export text. */
export const REDACTED = "[redacted]";

const RULES: Array<[RegExp, string]> = [
	// Platform unique ID: RepRap::GetDiagnosticsPart part 0 "Board ID: ...".
	[/(Board ID:\s*)\S+/gi, `$1${REDACTED}`],
	[/\b[0-9A-Z]{5}(?:-[0-9A-Z]{5}){3,7}\b/g, REDACTED],
	// WiFiInterface::Diagnostics prints "MAC address ..." and "IP address ...".
	[/\b[0-9a-f]{2}(?:[:-][0-9a-f]{2}){5}\b/gi, REDACTED],
	[/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g, REDACTED],
	[/\b(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}\b/gi, REDACTED],
	[/\b[0-9a-f]{1,4}::(?:[0-9a-f]{1,4}:?)+/gi, REDACTED],
	[/((?:ssid|host ?name|serial(?: number)?)\s*[:=]\s*).+/gi, `$1${REDACTED}`],
	[/\/dev\/serial\/by-id\/\S+/g, REDACTED],
	// Job and macro file names can carry personal names.
	[/(gcodes[\\/])[^"'\n]+?\.(?:gcode|g|gco|nc)\b/gi, `$1${REDACTED}`],
];

/** Names that are too generic to be private and would mangle the report. */
const GENERIC = /^(duet\s?\d?(?:\s?\w+)?|duetpi|printer|my duet|raspberrypi|localhost)$/i;

interface ModelLike {
	network?: { hostname?: string; name?: string; interfaces?: Array<{ ssid?: string; actualIP?: string; mac?: string } | null> };
	boards?: Array<{ uniqueId?: string | null } | null>;
}

/** Strings the object model says are private. */
export function sensitiveStrings(model: unknown): Array<string> {
	const m = model as ModelLike;
	const out = [m?.network?.hostname, m?.network?.name];
	for (const i of m?.network?.interfaces ?? []) out.push(i?.ssid, i?.actualIP, i?.mac);
	for (const b of m?.boards ?? []) out.push(b?.uniqueId ?? undefined);
	return out.filter((s): s is string => typeof s === "string" && s.length >= 3 && !GENERIC.test(s) && s !== "0.0.0.0");
}

export function redact(text: string, extra: Array<string> = []): string {
	let out = text;
	// Longest first so a name inside a longer one is not half replaced.
	for (const s of [...extra].sort((a, b) => b.length - a.length)) {
		out = out.replace(new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), REDACTED);
	}
	for (const [re, to] of RULES) out = out.replace(re, to);
	return out;
}
