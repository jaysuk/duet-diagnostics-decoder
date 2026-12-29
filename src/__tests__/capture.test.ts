import { describe, expect, it, vi } from "vitest";

import { boardTargets, captureBoards, captureText, isJobRunning } from "../model/capture";
import { EXPANSION_TOOL, MB6HC_STANDALONE } from "./fixtures/samples";

const model = { boards: [{ shortName: "MB6HC", canAddress: 0 }, { shortName: "TOOL1LC", canAddress: 121 }, null, { shortName: "X", canAddress: 1 }] };

describe("capture", () => {
	it("targets the mainboard then every CAN board", () => {
		expect(boardTargets(model).map((t) => t.address)).toEqual([0, 121, 1]);
		expect(boardTargets({ boards: [] })).toHaveLength(1);
		expect(boardTargets(undefined)).toHaveLength(1);
	});

	it("knows when a job is running", () => {
		expect(isJobRunning({ state: { status: "processing" } })).toBe(true);
		expect(isJobRunning({ state: { status: "idle" } })).toBe(false);
	});

	it("sends one at a time and carries on after failures", async () => {
		let active = 0;
		let max = 0;
		const sent: Array<string> = [];
		const machine = {
			async sendCode(code: string, fromInput?: boolean, logReply?: boolean) {
				// logReply false: reading a report must not pop up notifications in DWC.
				expect([fromInput, logReply]).toEqual([false, false]);
				sent.push(code);
				max = Math.max(max, ++active);
				await Promise.resolve();
				active--;
				if (code === "M122") return MB6HC_STANDALONE;
				if (code === "M122 B121") return "Error: M122: Timed out awaiting response from board 121 to request type 2";
				throw new Error("disconnected");
			},
		};
		const result = await captureBoards(machine, boardTargets(model));
		expect(sent).toEqual(["M122", "M122 B121", "M122 B1"]);
		expect(max).toBe(1);
		expect(result.map((r) => r.error)).toEqual([undefined, "badReply", "sendFailed"]);
	});

	it("times out a board that never answers and stops when cancelled", async () => {
		vi.useFakeTimers();
		let cancel = false;
		const machine = { sendCode: (code: string) => (code === "M122" ? new Promise<string>(() => {}) : Promise.resolve(EXPANSION_TOOL)) };
		const run = captureBoards(machine, boardTargets(model), { cancelled: () => cancel, onProgress: (done) => { if (done === 1) cancel = true; }, timeoutMs: 100 });
		await vi.advanceTimersByTimeAsync(200);
		const result = await run;
		vi.useRealTimers();
		expect(result[0]).toMatchObject({ ok: false, error: "timeout" });
		expect(result.length).toBe(2);
	});

	it("adds the board header when a reply lacks it", () => {
		const text = captureText([{ address: 5, name: "", ok: true, text: "Duet EXP3HC firmware version 3.6.0 (x)" }]);
		expect(text.startsWith("Diagnostics for board 5:")).toBe(true);
	});
});
