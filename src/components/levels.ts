import type { Level } from "../model/findings";

/** Colour and icon per level; the text label is always shown too. */
export const LEVEL_STYLE: Record<Level, { color: string; icon: string }> = {
	problem: { color: "error", icon: "mdi-alert-octagon" },
	check: { color: "warning", icon: "mdi-alert" },
	normal: { color: "success", icon: "mdi-check-circle" },
	info: { color: "info", icon: "mdi-information" },
};
