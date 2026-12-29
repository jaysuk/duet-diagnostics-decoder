/** Saved captures on the SD card: versioned JSON holding the raw replies (re-decoded on load). */
import { type BoardCapture, captureText } from "./capture";
import { SNAPSHOT_DIR, SNAPSHOT_SCHEMA, SNAPSHOT_VERSION } from "./constants";

export interface Snapshot {
	schema: typeof SNAPSHOT_SCHEMA;
	version: number;
	/** ISO time the capture was taken. */
	created: string;
	note: string;
	boards: Array<BoardCapture>;
}

export interface FileMachine {
	getFileList(directory: string): Promise<Array<{ name: string; isDirectory: boolean }>>;
	makeDirectory(directory: string): Promise<unknown>;
	download(file: { filename: string; type: "text" }, showProgress: boolean, showSuccess: boolean, showError: boolean): Promise<unknown>;
	upload(file: { filename: string; content: string }, showProgress: boolean, showSuccess: boolean, showError: boolean): Promise<unknown>;
	delete(filename: string): Promise<unknown>;
}

export function makeSnapshot(boards: Array<BoardCapture>, note: string, now = new Date()): Snapshot {
	return { schema: SNAPSHOT_SCHEMA, version: SNAPSHOT_VERSION, created: now.toISOString(), note, boards };
}

export type ParsedSnapshot = { ok: true; snapshot: Snapshot } | { ok: false; reason: "corrupt" | "newer" };

export function parseSnapshot(content: unknown): ParsedSnapshot {
	let data: unknown = content;
	try {
		if (typeof data === "string") data = JSON.parse(data);
	} catch {
		return { ok: false, reason: "corrupt" };
	}
	const s = data as Partial<Snapshot> | null;
	if (!s || typeof s !== "object" || s.schema !== SNAPSHOT_SCHEMA || typeof s.version !== "number") return { ok: false, reason: "corrupt" };
	if (s.version > SNAPSHOT_VERSION) return { ok: false, reason: "newer" };
	if (!Array.isArray(s.boards) || typeof s.created !== "string") return { ok: false, reason: "corrupt" };
	const boards = s.boards.filter((b): b is BoardCapture => !!b && typeof b.text === "string" && typeof b.address === "number");
	return { ok: true, snapshot: { schema: SNAPSHOT_SCHEMA, version: s.version, created: s.created, note: String(s.note ?? ""), boards } };
}

export const snapshotText = (s: Snapshot): string => captureText(s.boards);

export function snapshotName(created: string, existing: Array<string>): string {
	const stamp = created.replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
	let name = `${stamp}.json`;
	for (let i = 2; existing.includes(name); i++) name = `${stamp}-${i}.json`;
	return name;
}

export const snapshotPath = (name: string): string => `${SNAPSHOT_DIR}/${name}`;

/** A missing folder means no snapshots yet. */
export async function listSnapshotNames(machine: FileMachine): Promise<Array<string>> {
	try {
		const files = await machine.getFileList(SNAPSHOT_DIR);
		return files.filter((f) => !f.isDirectory && f.name.toLowerCase().endsWith(".json")).map((f) => f.name).sort().reverse();
	} catch (e) {
		const err = e as Error;
		if (/NotFound/i.test(`${err?.constructor?.name} ${err?.name} ${err?.message}`)) return [];
		throw e;
	}
}

export interface SnapshotEntry { name: string; snapshot: Snapshot | null; problem?: "corrupt" | "newer" | "unreadable" }

export async function readSnapshot(machine: FileMachine, name: string): Promise<SnapshotEntry> {
	try {
		const content = await machine.download({ filename: snapshotPath(name), type: "text" }, false, false, false);
		const parsed = parseSnapshot(content);
		return parsed.ok ? { name, snapshot: parsed.snapshot } : { name, snapshot: null, problem: parsed.reason };
	} catch {
		return { name, snapshot: null, problem: "unreadable" };
	}
}

/** One file at a time; one unreadable file does not stop the rest. */
export async function loadSnapshots(machine: FileMachine, cancelled: () => boolean = () => false): Promise<Array<SnapshotEntry>> {
	const out: Array<SnapshotEntry> = [];
	for (const name of await listSnapshotNames(machine)) {
		if (cancelled()) break;
		out.push(await readSnapshot(machine, name));
	}
	return out;
}

export async function writeSnapshot(machine: FileMachine, name: string, snapshot: Snapshot): Promise<void> {
	try { await machine.makeDirectory(SNAPSHOT_DIR); } catch { /* already there; a real failure shows up in upload */ }
	await machine.upload({ filename: snapshotPath(name), content: JSON.stringify(snapshot, null, 1) }, false, false, false);
}

export async function saveNewSnapshot(machine: FileMachine, snapshot: Snapshot): Promise<string> {
	const name = snapshotName(snapshot.created, await listSnapshotNames(machine));
	await writeSnapshot(machine, name, snapshot);
	return name;
}

export async function deleteSnapshot(machine: FileMachine, name: string): Promise<void> {
	await machine.delete(snapshotPath(name));
}
