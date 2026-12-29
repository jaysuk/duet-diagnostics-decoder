<template>
	<div>
		<v-alert type="info" variant="tonal" class="mb-3">{{ t("capture.resetNotice") }}</v-alert>
		<v-alert v-if="!connected" type="warning" variant="tonal" class="mb-3">{{ t("capture.disconnected") }}</v-alert>
		<div class="d-flex flex-wrap ga-2 align-center mb-3">
			<v-btn color="primary" prepend-icon="mdi-download-network" data-test="capture" :disabled="!connected || busy" @click="requestCapture">
				{{ t("capture.button") }}
			</v-btn>
			<v-btn v-if="busy" variant="outlined" data-test="cancel" :disabled="cancelRequested" @click="cancelRequested = true">
				{{ t("capture.cancel") }}
			</v-btn>
		</div>
		<template v-if="busy">
			<div class="mb-1">{{ t("capture.progress", { done, total, command }) }}</div>
			<div v-if="waiting" class="mb-1 text-medium-emphasis">{{ t("capture.waiting") }}</div>
			<v-progress-linear :model-value="total ? (done / total) * 100 : 0" color="primary" class="mb-3" />
		</template>
		<v-alert v-for="b in failed" :key="b.address" type="error" variant="tonal" class="mb-2">
			{{ t("capture.failed", { command: commandFor(b.address), reason: t(`capture.errors.${b.error}`) }) }}
			<pre v-if="b.text" class="raw">{{ b.text }}</pre>
		</v-alert>
		<div v-if="!busy && !latest" class="text-medium-emphasis">{{ t("capture.empty") }}</div>

		<v-dialog v-model="confirmJob" max-width="420">
			<v-card>
				<v-card-title>{{ t("capture.jobTitle") }}</v-card-title>
				<v-card-text>{{ t("capture.jobText") }}</v-card-text>
				<v-card-actions>
					<v-spacer />
					<v-btn @click="confirmJob = false">{{ t("common.cancel") }}</v-btn>
					<v-btn color="warning" data-test="confirmJob" @click="run">{{ t("capture.jobConfirm") }}</v-btn>
				</v-card-actions>
			</v-card>
		</v-dialog>
	</div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";

import { useMachineStore } from "@/stores/machine";

import { boardTargets, captureBoards, captureText, commandFor, isJobRunning } from "../model/capture";
import { allFindings, countByLevel } from "../model/findings";
import { decode } from "../model/parse";
import { latest } from "../model/session";
import { t } from "./useT";

const emit = defineEmits<{ captured: [] }>();
const machine = useMachineStore();
const connected = computed(() => machine.isConnected);
const busy = ref(false);
const cancelRequested = ref(false);
const confirmJob = ref(false);
const done = ref(0);
const total = ref(0);
const command = ref("");
const waiting = ref(false);
const failed = computed(() => latest.value?.boards.filter((b) => !b.ok) ?? []);

onBeforeUnmount(() => { cancelRequested.value = true; });

function requestCapture(): void {
	if (isJobRunning(machine.model)) confirmJob.value = true;
	else void run();
}

async function run(): Promise<void> {
	confirmJob.value = false;
	busy.value = true;
	cancelRequested.value = false;
	try {
		const targets = boardTargets(machine.model);
		total.value = targets.length;
		const boards = await captureBoards(machine, targets, {
			cancelled: () => cancelRequested.value,
			connected: () => machine.isConnected,
			onWaiting: (on) => { waiting.value = on; },
			onProgress: (n, _total, next) => { done.value = n; command.value = commandFor(next.address); },
		});
		if (boards.length) {
			const counts = countByLevel(allFindings(decode(captureText(boards))));
			latest.value = { time: new Date().toISOString(), boards, counts };
			emit("captured");
		}
	} finally {
		busy.value = false;
	}
}
</script>

<style scoped>
.raw { white-space: pre-wrap; word-break: break-all; font-size: 0.8rem; }
</style>
