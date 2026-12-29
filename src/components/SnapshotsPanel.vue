<template>
	<div>
		<p class="mb-3">{{ t("snapshots.intro", { folder: SNAPSHOT_DIR }) }}</p>
		<v-alert v-if="!connected" type="warning" variant="tonal" class="mb-3">{{ t("snapshots.disconnected") }}</v-alert>
		<v-card variant="outlined" class="mb-3">
			<v-card-text>
				<v-text-field v-model="note" :label="t('snapshots.note')" density="compact" variant="outlined" hide-details class="mb-2" />
				<v-btn color="primary" data-test="save" :disabled="!connected || !latest || busy" @click="save">{{ t("snapshots.save") }}</v-btn>
				<span v-if="!latest" class="ms-2 text-caption">{{ t("snapshots.needCapture") }}</span>
			</v-card-text>
		</v-card>
		<div class="d-flex flex-wrap ga-2 mb-3">
			<v-btn variant="outlined" prepend-icon="mdi-refresh" data-test="list" :disabled="!connected || busy" :loading="busy" @click="refresh">{{ t("snapshots.list") }}</v-btn>
			<v-btn v-if="busy" variant="text" @click="stop = true">{{ t("common.cancel") }}</v-btn>
		</div>
		<v-alert v-if="error" type="error" variant="tonal" class="mb-3">{{ error }}</v-alert>
		<v-alert v-if="entries && !entries.length" type="info" variant="tonal">{{ t("snapshots.none") }}</v-alert>

		<v-list v-if="entries?.length" lines="two">
			<v-list-item v-for="e in entries" :key="e.name" class="px-0">
				<v-list-item-title>{{ e.snapshot ? new Date(e.snapshot.created).toLocaleString() : e.name }}</v-list-item-title>
				<v-list-item-subtitle>{{ e.snapshot ? (e.snapshot.note || e.name) : t(`snapshots.problem.${e.problem}`) }}</v-list-item-subtitle>
				<div class="d-flex flex-wrap ga-1 mt-1">
					<template v-if="e.snapshot">
						<v-btn size="small" variant="tonal" data-test="open" @click="open(e)">{{ t("snapshots.open") }}</v-btn>
						<v-btn size="small" variant="tonal" data-test="compare" :disabled="!latest && !base" @click="compareWith(e)">
							{{ base && base.name !== e.name ? t("snapshots.compareWithSelected") : t("snapshots.compareCurrent") }}
						</v-btn>
						<v-btn size="small" variant="text" @click="base = e">{{ base?.name === e.name ? t("snapshots.selected") : t("snapshots.select") }}</v-btn>
						<v-btn size="small" variant="text" data-test="rename" @click="startRename(e)">{{ t("snapshots.rename") }}</v-btn>
					</template>
					<v-btn size="small" variant="text" color="error" data-test="delete" @click="deleting = e">{{ t("snapshots.delete") }}</v-btn>
				</div>
			</v-list-item>
		</v-list>

		<CompareView v-if="comparison" :result="comparison" class="mt-3" />

		<v-dialog :model-value="!!deleting" max-width="420" @update:model-value="deleting = null">
			<v-card>
				<v-card-title>{{ t("snapshots.deleteTitle") }}</v-card-title>
				<v-card-text>{{ t("snapshots.deleteText", { file: deleting ? snapshotPath(deleting.name) : "" }) }}</v-card-text>
				<v-card-actions>
					<v-spacer />
					<v-btn @click="deleting = null">{{ t("common.cancel") }}</v-btn>
					<v-btn color="error" data-test="confirmDelete" @click="remove">{{ t("snapshots.delete") }}</v-btn>
				</v-card-actions>
			</v-card>
		</v-dialog>
		<v-dialog :model-value="!!renaming" max-width="420" @update:model-value="renaming = null">
			<v-card>
				<v-card-title>{{ t("snapshots.rename") }}</v-card-title>
				<v-card-text>
					<p class="mb-2">{{ t("snapshots.overwriteText", { file: renaming ? snapshotPath(renaming.name) : "" }) }}</p>
					<v-text-field v-model="newNote" :label="t('snapshots.note')" density="compact" variant="outlined" />
				</v-card-text>
				<v-card-actions>
					<v-spacer />
					<v-btn @click="renaming = null">{{ t("common.cancel") }}</v-btn>
					<v-btn color="primary" data-test="confirmRename" @click="rename">{{ t("snapshots.overwrite") }}</v-btn>
				</v-card-actions>
			</v-card>
		</v-dialog>
	</div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from "vue";

import { useMachineStore } from "@/stores/machine";

import { captureText } from "../model/capture";
import { compare, type Comparison } from "../model/compare";
import { SNAPSHOT_DIR } from "../model/constants";
import { decode } from "../model/parse";
import { latest } from "../model/session";
import { deleteSnapshot, type FileMachine, loadSnapshots, makeSnapshot, saveNewSnapshot, type Snapshot, type SnapshotEntry, snapshotPath, snapshotText, writeSnapshot } from "../model/snapshot";
import CompareView from "./CompareView.vue";
import { t } from "./useT";

const emit = defineEmits<{ open: [snapshot: Snapshot] }>();
const machine = useMachineStore();
const files = machine as unknown as FileMachine;
const connected = computed(() => machine.isConnected);

const entries = shallowRef<Array<SnapshotEntry> | null>(null);
const base = shallowRef<SnapshotEntry | null>(null);
const comparison = shallowRef<Comparison | null>(null);
const deleting = shallowRef<SnapshotEntry | null>(null);
const renaming = shallowRef<SnapshotEntry | null>(null);
const note = ref("");
const newNote = ref("");
const busy = ref(false);
const error = ref("");
const stop = ref(false);

onBeforeUnmount(() => { stop.value = true; });

async function guard(action: () => Promise<void>, key: string): Promise<void> {
	busy.value = true;
	error.value = "";
	try {
		await action();
	} catch (e) {
		error.value = t(`snapshots.${key}`, { message: e instanceof Error ? e.message : String(e) });
	} finally {
		busy.value = false;
	}
}

const reload = async () => {
	stop.value = false;
	entries.value = await loadSnapshots(files, () => stop.value);
};
const refresh = () => guard(reload, "listFailed");

const save = () => guard(async () => {
	if (!latest.value) return;
	const snapshot = makeSnapshot(latest.value.boards, note.value.trim(), new Date(latest.value.time));
	await saveNewSnapshot(files, snapshot);
	note.value = "";
	await reload();
}, "saveFailed");

function open(e: SnapshotEntry): void {
	if (e.snapshot) emit("open", e.snapshot);
}

function compareWith(e: SnapshotEntry): void {
	if (!e.snapshot) return;
	const side = (s: Snapshot) => ({ decoded: decode(snapshotText(s)), time: s.created });
	const chosen = base.value?.name !== e.name ? base.value?.snapshot : null;
	const other = chosen ? side(chosen) : latest.value ? { decoded: decode(captureText(latest.value.boards)), time: latest.value.time } : null;
	if (!other) return;
	const mine = side(e.snapshot);
	// Oldest first, whichever button was pressed.
	comparison.value = mine.time <= other.time ? compare(mine, other) : compare(other, mine);
}

function startRename(e: SnapshotEntry): void {
	renaming.value = e;
	newNote.value = e.snapshot?.note ?? "";
}

const rename = () => guard(async () => {
	const e = renaming.value;
	renaming.value = null;
	if (!e?.snapshot) return;
	await writeSnapshot(files, e.name, { ...e.snapshot, note: newNote.value.trim() });
	await reload();
}, "saveFailed");

const remove = () => guard(async () => {
	const e = deleting.value;
	deleting.value = null;
	if (!e) return;
	await deleteSnapshot(files, e.name);
	if (base.value?.name === e.name) base.value = null;
	comparison.value = null;
	await reload();
}, "deleteFailed");
</script>
