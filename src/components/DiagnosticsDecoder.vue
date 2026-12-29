<template>
	<v-container fluid class="pa-2 pa-sm-4">
		<v-card>
			<v-tabs v-model="tab" show-arrows>
				<v-tab value="capture">{{ t("tabs.capture") }}</v-tab>
				<v-tab value="paste">{{ t("tabs.paste") }}</v-tab>
				<v-tab value="snapshots">{{ t("tabs.snapshots") }}</v-tab>
				<v-tab value="export">{{ t("tabs.export") }}</v-tab>
				<v-tab value="about">{{ t("tabs.about") }}</v-tab>
			</v-tabs>
			<v-card-text>
				<v-tabs-window v-model="tab">
					<v-tabs-window-item value="capture">
						<CapturePanel @captured="showLatest" />
						<template v-if="live">
							<h2 class="text-h6 my-3">{{ t("capture.result") }}</h2>
							<ReportView :decoded="live" />
						</template>
					</v-tabs-window-item>
					<v-tabs-window-item value="paste">
						<PastePanel @decode="showPaste" />
						<template v-if="pasted">
							<h2 class="text-h6 my-3">{{ t("paste.result") }}</h2>
							<ReportView :decoded="pasted" />
						</template>
					</v-tabs-window-item>
					<v-tabs-window-item value="snapshots">
						<SnapshotsPanel @open="showSnapshot" />
						<template v-if="opened">
							<h2 class="text-h6 my-3">{{ t("snapshots.opened", { note: opened.note }) }}</h2>
							<ReportView :decoded="opened.decoded" />
						</template>
					</v-tabs-window-item>
					<v-tabs-window-item value="export">
						<p v-if="current" class="mb-2">{{ t(`export.source.${current.source}`) }}</p>
						<ExportPanel :decoded="current?.decoded ?? null" />
					</v-tabs-window-item>
					<v-tabs-window-item value="about">
						<AboutPanel plugin-id="DiagnosticsDecoder" title="Diagnostics Decoder"
							:description="t('about')" :model="machineStore.model" :repo="DOCS_URL"
							:update-available="updateState?.updateAvailable ?? false" :latest-version="updateState?.latestVersion"
							:checking="checking" :applying="applying" :pending-reload="pendingReload" :auto-check="autoCheck"
							@check-update="runUpdateCheck({ force: true })" @apply-update="applyUpdateNow" @toggle-auto-check="toggleAuto" />
					</v-tabs-window-item>
				</v-tabs-window>
			</v-card-text>
		</v-card>
	</v-container>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";

import { AboutPanel } from "dwc-plugin-runtime";

import { useMachineStore } from "@/stores/machine";

import { captureText } from "../model/capture";
import { DOCS_URL } from "../model/constants";
import { type Decoded, decode } from "../model/parse";
import { latest } from "../model/session";
import { type Snapshot, snapshotText } from "../model/snapshot";
import { applyUpdateNow, applying, checking, pendingReload, runUpdateCheck, setUpdateChecksEnabled, updateChecksEnabled, updateState } from "../model/updateCheck";
import CapturePanel from "./CapturePanel.vue";
import ExportPanel from "./ExportPanel.vue";
import PastePanel from "./PastePanel.vue";
import ReportView from "./ReportView.vue";
import SnapshotsPanel from "./SnapshotsPanel.vue";
import { t } from "./useT";

const machineStore = useMachineStore();
const tab = ref("capture");

const live = computed(() => (latest.value ? decode(captureText(latest.value.boards)) : null));
const pasted = shallowRef<Decoded | null>(null);
const opened = shallowRef<{ note: string; decoded: Decoded } | null>(null);
/** What the Export tab shares: whatever was produced or opened last. */
const last = ref<"capture" | "paste" | "snapshot" | null>(latest.value ? "capture" : null);
const current = computed(() => {
	const by = { capture: live.value, paste: pasted.value, snapshot: opened.value?.decoded ?? null };
	const source = last.value;
	const decoded = source ? by[source] : null;
	return source && decoded ? { source, decoded } : null;
});

function showLatest(): void { last.value = "capture"; }
function showPaste(text: string): void {
	pasted.value = decode(text);
	last.value = "paste";
}
function showSnapshot(s: Snapshot): void {
	opened.value = { note: s.note, decoded: decode(snapshotText(s)) };
	last.value = "snapshot";
}

const autoCheck = ref(updateChecksEnabled());
function toggleAuto(value: boolean | null): void {
	autoCheck.value = value === true;
	setUpdateChecksEnabled(autoCheck.value);
}
</script>
