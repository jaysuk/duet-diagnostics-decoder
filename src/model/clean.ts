/**
 * Undo the damage that copying M122 output through a forum, a console log or a terminal program does.
 * Pure. Never drops a line: the untouched original is kept beside the cleaned text.
 */
export interface Line {
	/** Original text, exactly as pasted. */
	raw: string;
	/** Cleaned text used by the parsers. */
	text: string;
}

const QUOTE = /^(?:\s*>)+\s?/;
const FENCE = /^\s*(?:```+|~~~+)[\w-]*\s*$/;
const BBCODE = /\[\/?(?:code|quote|size|font|color|b|i)(?:=[^\]]*)?\]/gi;
// "10:00:00", "[10:00:00.123]", "29/12/2026, 10:00:00 PM", "2026-12-29 10:00:00"
const TIMESTAMP = /^\[?(?:\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}[,T ]\s*)?\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?(?:\s?[AaPp]\.?[Mm]\.?)?\]?\s*(?:[|>-]\s+|:\s+)?/;
const SERIAL_PREFIX = /^(?:(?:recv|received|rx|reply)\s*:|<<<?|<)\s*/i;
const COMMAND_ECHO = /^M122(?:\s+[A-Z]-?\d+)*\s*:\s*/i;

export function cleanLine(raw: string): string {
	let s = raw.replace(/[\u200b\ufeff]/g, "").replace(/\u00a0/g, " ");
	s = s.replace(QUOTE, "");
	if (FENCE.test(s)) return "";
	s = s.replace(BBCODE, "").trim();
	s = s.replace(TIMESTAMP, "");
	s = s.replace(SERIAL_PREFIX, "");
	s = s.replace(COMMAND_ECHO, "");
	return s.trim();
}

export function toLines(input: string): Array<Line> {
	return String(input ?? "").split(/\r\n|\r|\n/).map((raw) => ({ raw, text: cleanLine(raw) }));
}
