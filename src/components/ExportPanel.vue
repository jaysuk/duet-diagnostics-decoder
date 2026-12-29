<template>
	<div>
		<v-alert v-if="!decoded || !decoded.reports.length" type="info" variant="tonal">{{ t("export.empty") }}</v-alert>
		<template v-else>
			<v-switch v-model="redactPrivate" :label="t('export.redact')" color="primary" hide-details data-test="redact" />
			<v-alert v-if="!redactPrivate" type="warning" variant="tonal" density="compact" class="mb-2">{{ t("export.redactOff") }}</v-alert>
			<v-text-field v-model="note" :label="t('export.note')" density="compact" variant="outlined" />
			<v-btn-toggle v-model="format" mandatory density="compact" class="mb-2" color="primary">
				<v-btn value="markdown">{{ t("export.markdown") }}</v-btn>
				<v-btn value="json">{{ t("export.json") }}</v-btn>
			</v-btn-toggle>
			<div class="d-flex flex-wrap ga-2 mb-2">
				<v-btn color="primary" prepend-icon="mdi-content-copy" data-test="copy" @click="copy">{{ t("export.copy") }}</v-btn>
				<v-btn variant="outlined" prepend-icon="mdi-download" data-test="download" @click="download">{{ t("export.download") }}</v-btn>
				<span v-if="status" role="status" class="align-self-center">{{ status }}</span>
			</div>
			<div class="text-subtitle-2">{{ t("export.preview") }}</div>
			<pre class="preview" data-test="preview">{{ output }}</pre>
		</template>
	</div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";

import { copyText, downloadBlob } from "dwc-plugin-runtime";

import { useMachineStore } from "@/stores/machine";

import { toBundle, toMarkdown } from "../model/exporter";
import type { Decoded } from "../model/parse";
import { sensitiveStrings } from "../model/redact";
import { t } from "./useT";

const props = defineProps<{ decoded: Decoded | null }>();
const machine = useMachineStore();
const redactPrivate = ref(true);
const note = ref("");
const format = ref<"markdown" | "json">("markdown");
const status = ref("");

const output = computed(() => {
	if (!props.decoded) return "";
	const opts = { note: note.value, redactPrivate: redactPrivate.value, sensitive: sensitiveStrings(machine.model) };
	return format.value === "markdown" ? toMarkdown(props.decoded, t, opts) : toBundle(props.decoded, opts);
});
watch(output, () => { status.value = ""; });

async function copy(): Promise<void> {
	status.value = t((await copyText(output.value)) ? "export.copied" : "export.copyFailed");
}
function download(): void {
	const md = format.value === "markdown";
	downloadBlob(md ? "diagnostics.md" : "diagnostics.json", output.value, md ? "text/markdown" : "application/json");
}
</script>

<style scoped>
.preview { white-space: pre-wrap; word-break: break-all; font-size: 0.75rem; max-height: 50vh; overflow: auto; }
</style>
