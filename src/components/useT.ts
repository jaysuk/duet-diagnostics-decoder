import i18n from "@/i18n";

/** Plugin-prefixed translate function. */
export const t = (key: string, named?: Record<string, unknown>): string =>
	i18n.global.t(`plugins.diagnosticsDecoder.${key}`, named ?? {}) as string;
