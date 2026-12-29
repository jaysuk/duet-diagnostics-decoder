import { flushPromises } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mountInDwc, resetDwc } from "dwc-plugin-test-kit";

import { EXPANSION_TOOL, MB6HC_STANDALONE } from "../src/__tests__/fixtures/samples";

const machine = vi.hoisted(() => ({
	isConnected: true,
	model: {} as Record<string, unknown>,
	codes: [] as Array<string>,
	files: {} as Record<string, string>,
	writes: [] as Array<string>,
	deletes: [] as Array<string>,
	reads: 0,
	replies: {} as Record<string, string>,
	async sendCode(code: string) { this.codes.push(code); return this.replies[code] ?? ""; },
	async getFileList() { this.reads++; return Object.keys(this.files).map((p) => ({ name: p.split("/").pop()!, isDirectory: false })); },
	async makeDirectory() {},
	async download(f: { filename: string }) { return this.files[f.filename]; },
	async upload(f: { filename: string; content: string }) { this.writes.push(f.filename); this.files[f.filename] = f.content; },
	async delete(name: string) { this.deletes.push(name); delete this.files[name]; },
}));
vi.mock("@/stores/machine", () => ({ useMachineStore: () => machine }));
// The kit returns bare keys; append the values so file names and counts can be asserted.
vi.mock("../src/components/useT", () => ({ t: (key: string, named?: Record<string, unknown>) => `plugins.diagnosticsDecoder.${key}${named ? " " + Object.values(named).join(" ") : ""}` }));

import DecoderWidget from "../src/components/DecoderWidget.vue";
import DiagnosticsDecoder from "../src/components/DiagnosticsDecoder.vue";
import { latest } from "../src/model/session";

const byTest = (w: ReturnType<typeof mountInDwc>, id: string) => w.find(`[data-test="${id}"]`);
const tab = async (w: ReturnType<typeof mountInDwc>, value: string) => {
	const index = ["capture", "paste", "snapshots", "export", "about"].indexOf(value);
	await w.findAll(".v-tab")[index].trigger("click");
	await flushPromises();
};

describe("Diagnostics Decoder page", () => {
	beforeEach(() => {
		resetDwc();
		latest.value = null;
		Object.assign(machine, { isConnected: true, codes: [], files: {}, writes: [], deletes: [], reads: 0 });
		machine.model = { boards: [{ canAddress: 0 }, { canAddress: 121 }], state: { status: "idle" } };
		machine.replies = { M122: MB6HC_STANDALONE, "M122 B121": EXPANSION_TOOL };
	});

	it("opens empty without any machine request", async () => {
		const w = mountInDwc(DiagnosticsDecoder);
		await flushPromises();
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.empty");
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.resetNotice");
		expect([machine.codes, machine.writes, machine.reads]).toEqual([[], [], 0]);
	});

	it("shows the disconnected state and disables capture", () => {
		machine.isConnected = false;
		const w = mountInDwc(DiagnosticsDecoder);
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.disconnected");
		expect(byTest(w, "capture").attributes("disabled")).toBeDefined();
	});

	it("captures every board, shows findings, then saves a snapshot and deletes it after confirming", async () => {
		const w = mountInDwc(DiagnosticsDecoder);
		await byTest(w, "capture").trigger("click");
		await flushPromises();
		expect(machine.codes).toEqual(["M122", "M122 B121"]);
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.result");
		expect(machine.writes).toEqual([]);

		await tab(w, "snapshots");
		await byTest(w, "save").trigger("click");
		await flushPromises();
		expect(machine.writes).toHaveLength(1);
		expect(machine.writes[0]).toMatch(/^0:\/sys\/DiagnosticsDecoder\/.*\.json$/);

		await byTest(w, "delete").trigger("click");
		await flushPromises();
		expect(machine.deletes).toEqual([]);
		expect(document.body.textContent).toContain(machine.writes[0]);
		(document.body.querySelector('[data-test="confirmDelete"]') as HTMLElement).click();
		await flushPromises();
		expect(machine.deletes).toEqual([machine.writes[0]]);
		expect(machine.codes).toHaveLength(2);
	});

	it("asks before capturing during a job", async () => {
		machine.model = { boards: [{ canAddress: 0 }], state: { status: "processing" } };
		const w = mountInDwc(DiagnosticsDecoder);
		await byTest(w, "capture").trigger("click");
		await flushPromises();
		expect(machine.codes).toEqual([]);
		(document.body.querySelector('[data-test="confirmJob"]') as HTMLElement).click();
		await flushPromises();
		expect(machine.codes).toEqual(["M122"]);
	});

	it("reports a failed board and still shows the others", async () => {
		vi.useFakeTimers();
		machine.replies = { M122: MB6HC_STANDALONE };
		const w = mountInDwc(DiagnosticsDecoder);
		await byTest(w, "capture").trigger("click");
		await vi.advanceTimersByTimeAsync(1000);
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.waiting");
		await vi.advanceTimersByTimeAsync(9000);
		vi.useRealTimers();
		await flushPromises();
		expect(machine.codes).toEqual(["M122", "M122 B121", "M122 B121"]);
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.failed");
		expect(w.text()).toContain("plugins.diagnosticsDecoder.capture.result");
	});

	it("decodes a paste while disconnected and previews a redacted export", async () => {
		machine.isConnected = false;
		const w = mountInDwc(DiagnosticsDecoder);
		await tab(w, "paste");
		await w.find('[data-test="paste"] textarea').setValue(MB6HC_STANDALONE);
		await byTest(w, "decode").trigger("click");
		await flushPromises();
		expect(w.text()).toContain("plugins.diagnosticsDecoder.paste.result");
		await tab(w, "export");
		const preview = byTest(w, "preview").text();
		expect(preview).toContain("=== Diagnostics ===");
		expect(preview).not.toContain("08DJM-956BA");
		expect([machine.codes, machine.writes, machine.reads]).toEqual([[], [], 0]);
	});

	it("widget never sends anything", () => {
		const w = mountInDwc(DecoderWidget);
		expect(w.text()).toContain("plugins.diagnosticsDecoder.widget.empty");
		latest.value = { time: new Date().toISOString(), boards: [], counts: { problem: 2, check: 1, normal: 0, info: 0 } };
		expect(mountInDwc(DecoderWidget).text()).toContain("plugins.diagnosticsDecoder.levels.problem: 2");
		expect(machine.codes).toEqual([]);
	});
});
