import { describe, expect, it, vi } from "vitest";

import { boardTargets, captureBoards, captureText, httpSessions, isJobRunning } from "../model/capture";
import { decode } from "../model/parse";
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

	it("never shows one board's report under another board, and asks again when a reply was mixed up", async () => {
		vi.useFakeTimers();
		const tool = (n: number) => EXPANSION_TOOL.replace("board 121", `board ${n}`);
		const replies: Record<string, Array<string>> = {
			// B121 first gets the mainboard's report again; B1 gets both boards in one reply (both seen on a real machine).
			"M122": [MB6HC_STANDALONE], "M122 B121": [MB6HC_STANDALONE, tool(121)], "M122 B1": [`${MB6HC_STANDALONE}\n${tool(121)}\n${tool(1)}`],
		};
		const run = captureBoards({ sendCode: async (code) => replies[code].shift() ?? "" }, boardTargets(model));
		await vi.advanceTimersByTimeAsync(60000);
		const result = await run;
		vi.useRealTimers();
		expect(result.map((r) => r.ok)).toEqual([true, true, true]);
		expect(decode(captureText(result)).reports.map((r) => [r.kind, r.address])).toEqual([["main", null], ["expansion", 121], ["expansion", 1]]);
	});

	it("leaves a board out when only another board's report ever comes back", async () => {
		vi.useFakeTimers();
		const run = captureBoards({ sendCode: async () => MB6HC_STANDALONE }, boardTargets(model));
		await vi.advanceTimersByTimeAsync(120000);
		const result = await run;
		vi.useRealTimers();
		expect(result.map((r) => [r.error, r.text === ""])).toEqual([[undefined, false], ["badReply", true], ["badReply", true]]);
		expect(decode(captureText(result)).reports).toHaveLength(1);
	});

	it("waits between boards only when another client is connected", async () => {
		expect(httpSessions("x\nHTTP sessions: 2 of 8\ny")).toBe(2);
		expect(httpSessions("no such line")).toBe(1);
		vi.useFakeTimers();
		const gaps = async (main: string) => {
			const at: Array<number> = [];
			const run = captureBoards({ sendCode: async (code) => { at.push(Date.now()); return code === "M122" ? main : EXPANSION_TOOL.replace("board 121", `board ${code.slice(6)}`); } }, boardTargets(model));
			await vi.advanceTimersByTimeAsync(60000);
			await run;
			return at.slice(1).map((v, i) => v - at[i]);
		};
		expect(await gaps(MB6HC_STANDALONE)).toEqual([0, 0]);
		expect(await gaps(MB6HC_STANDALONE.replace("HTTP sessions: 1", "HTTP sessions: 2"))).toEqual([9000, 9000]);
		vi.useRealTimers();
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
		// Cancelled before the second board was asked, so nothing more is sent.
		expect(result.length).toBe(1);
	});

	it("adds the board header when a reply lacks it", () => {
		const text = captureText([{ address: 5, name: "", ok: true, text: "Duet EXP3HC firmware version 3.6.0 (x)" }]);
		expect(text.startsWith("Diagnostics for board 5:")).toBe(true);
	});
});
