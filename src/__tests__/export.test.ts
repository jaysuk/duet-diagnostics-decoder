import { describe, expect, it } from "vitest";

import { fence, toBundle, toMarkdown } from "../model/exporter";
import { decode } from "../model/parse";
import { redact, sensitiveStrings } from "../model/redact";
import { DUET2_WIFI, MB6HC_STANDALONE } from "./fixtures/samples";

const t = (key: string) => key;
const model = { network: { hostname: "bobsprinter", name: "Bob's Voron", interfaces: [{ ssid: "BobHomeNet", actualIP: "10.0.0.5", mac: "aa:bb:cc:dd:ee:ff" }] } };

describe("redaction", () => {
	const text = `${DUET2_WIFI}\nbobsprinter BobHomeNet\nSSID: secretnet\nFile 0:/gcodes/alice gift.gcode is selected`;

	it("hides IDs, addresses, network names and file names by default", () => {
		const md = toMarkdown(decode(text), t, { redactPrivate: true, sensitive: sensitiveStrings(model) });
		for (const secret of ["08DGM-956DA", "84:f3:eb", "192.168.1.77", "bobsprinter", "BobHomeNet", "secretnet", "alice gift"]) expect(md, secret).not.toContain(secret);
		expect(md).toContain("Signal strength -52dBm");
		expect(md).toContain("version 3.5.4");
	});

	it("keeps them when switched off", () => {
		expect(toMarkdown(decode(DUET2_WIFI), t, { redactPrivate: false })).toContain("192.168.1.77");
	});

	it("redacts the JSON bundle and keeps it valid", () => {
		const bundle = JSON.parse(toBundle(decode(text), { redactPrivate: true, note: "ip 10.1.2.3" }));
		expect(JSON.stringify(bundle)).not.toContain("10.1.2.3");
		expect(JSON.stringify(bundle)).not.toContain("08DGM-956DA");
		expect(bundle.reports[0].raw).toContain("=== Diagnostics ===");
	});

	it("leaves a generic hostname alone", () => {
		expect(sensitiveStrings({ network: { hostname: "duet3" } })).toEqual([]);
		expect(redact("Duet 3 MB6HC")).toBe("Duet 3 MB6HC");
	});
});

describe("fences", () => {
	it("outlast backticks in the content", () => {
		expect(fence("a ```` b")).toBe("`````\na ```` b\n`````");
		expect(fence("plain").startsWith("```\n")).toBe(true);
		const md = toMarkdown(decode(`${MB6HC_STANDALONE}\nodd \`\`\` line`), t, { redactPrivate: false });
		expect(md).toContain("````\n=== Diagnostics ===");
	});
});
