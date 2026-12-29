import { describe, expect, it } from "vitest";

import { compare } from "../model/compare";
import { SNAPSHOT_DIR } from "../model/constants";
import { decode } from "../model/parse";
import { type FileMachine, listSnapshotNames, loadSnapshots, makeSnapshot, parseSnapshot, saveNewSnapshot, snapshotName } from "../model/snapshot";
import { EXPANSION_TOOL, MB6HC_STANDALONE } from "./fixtures/samples";

class DirectoryNotFoundError extends Error {}

function fake(files: Record<string, string> = {}, exists = true): FileMachine & { files: Record<string, string> } {
	return {
		files,
		async getFileList() {
			if (!exists) throw new DirectoryNotFoundError("nope");
			return Object.keys(files).map((p) => ({ name: p.split("/").pop()!, isDirectory: false }));
		},
		async makeDirectory() { exists = true; },
		async download(f) {
			if (files[f.filename] === undefined || f.filename.includes("vanished")) throw new Error("gone");
			return files[f.filename];
		},
		async upload(f) { files[f.filename] = f.content; },
		async delete(name) { delete files[name]; },
	};
}

const boards = [{ address: 0, name: "MB6HC", ok: true, text: MB6HC_STANDALONE }];

describe("snapshots", () => {
	it("treats a missing folder as empty but reports other errors", async () => {
		expect(await listSnapshotNames(fake({}, false))).toEqual([]);
		const broken = fake();
		broken.getFileList = async () => { throw new Error("disconnected"); };
		await expect(listSnapshotNames(broken)).rejects.toThrow("disconnected");
	});

	it("saves without overwriting and loads back", async () => {
		const m = fake({}, false);
		const snap = makeSnapshot(boards, "before", new Date("2026-12-29T10:00:00Z"));
		const first = await saveNewSnapshot(m, snap);
		const second = await saveNewSnapshot(m, snap);
		expect(first).toBe("20261229-100000.json");
		expect(second).toBe("20261229-100000-2.json");
		expect((await loadSnapshots(m))[0].snapshot?.note).toBe("before");
	});

	it("tolerates corrupt, newer and vanished files", async () => {
		const m = fake({
			[`${SNAPSHOT_DIR}/a.json`]: "{not json",
			[`${SNAPSHOT_DIR}/b.json`]: JSON.stringify({ schema: "diagnostics-decoder/snapshot", version: 99, created: "x", boards: [] }),
			[`${SNAPSHOT_DIR}/vanished.json`]: "{}",
			[`${SNAPSHOT_DIR}/d.json`]: JSON.stringify(makeSnapshot(boards, "ok")),
		});
		const list = await loadSnapshots(m);
		expect(list.map((e) => e.problem)).toEqual(["unreadable", undefined, "newer", "corrupt"]);
		expect(parseSnapshot(null)).toEqual({ ok: false, reason: "corrupt" });
		expect(snapshotName("2026-01-02T03:04:05.000Z", [])).toBe("20260102-030405.json");
	});
});

describe("compare", () => {
	const side = (text: string, time: string) => ({ decoded: decode(text), time });

	it("does not subtract since-read counters, but does since-boot ones", () => {
		const a = MB6HC_STANDALONE.replace("under voltage events: 0", "under voltage events: 1").replace("hiccups added 0/0", "hiccups added 5/0");
		const b = MB6HC_STANDALONE.replace("01:02:03 ago", "02:02:03 ago").replace("under voltage events: 0", "under voltage events: 3").replace("hiccups added 0/0", "hiccups added 2/0");
		const r = compare(side(a, "2026-12-29T10:00:00Z"), side(b, "2026-12-29T11:00:00Z")).boards[0];
		expect(r.reset).toBe(false);
		expect(r.changes.find((c) => c.key === "vinUnder")?.delta).toBe(2);
		expect(r.changes.find((c) => c.key === "hiccups")).toMatchObject({ before: 5, after: 2, kind: "sinceRead" });
		expect(r.changes.find((c) => c.key === "hiccups")?.delta).toBeUndefined();
	});

	it("notices resets, firmware changes, new and resolved findings and added boards", () => {
		const a = `${MB6HC_STANDALONE.replace("lost 0", "lost 4")}`;
		const b = `${MB6HC_STANDALONE.replace("01:02:03 ago", "00:00:30 ago").replace("version 3.6.0", "version 3.6.1").replace("max retries 0", "max retries 2")}\n${EXPANSION_TOOL}`;
		const r = compare(side(a, "2026-12-29T10:00:00Z"), side(b, "2026-12-29T11:00:00Z"));
		expect(r.boards[0]).toMatchObject({ reset: true, firmwareChanged: true });
		expect(r.boards[1]).toMatchObject({ board: 121, onlyIn: "after" });
		expect(r.newFindings.map((f) => f.code)).toContain("sdRetries");
		expect(r.resolved.map((f) => f.code)).toContain("canLost");
	});
});
