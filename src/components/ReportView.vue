<template>
	<div>
		<v-alert v-if="!decoded.reports.length" type="warning" variant="tonal" class="mb-3">{{ t("report.nothing") }}</v-alert>
		<template v-else>
			<v-alert v-for="r in incomplete" :key="`inc-${r.address}`" type="warning" variant="tonal" class="mb-3">
				{{ t("report.incomplete", { board: boardLabel(r.address, t), missing: r.missing.join(", ") }) }}
			</v-alert>
			<CrashDetails :decoded="decoded" />
			<v-btn-toggle v-model="view" mandatory color="primary" variant="outlined" density="comfortable" class="mb-3">
				<v-btn value="findings">{{ t("lineView.findings") }}</v-btn>
				<v-btn value="lines">{{ t("lineView.lines") }}</v-btn>
			</v-btn-toggle>
			<FindingsList v-if="view === 'findings'" :findings="findings" />
			<LinesView v-else :decoded="decoded" :findings="findings" />
		</template>

		<h3 class="text-subtitle-1 mt-4 mb-2">{{ t("report.raw") }}</h3>
		<v-expansion-panels multiple variant="accordion">
			<v-expansion-panel v-for="(r, i) in decoded.reports" :key="i">
				<v-expansion-panel-title>
					{{ boardLabel(r.address, t) }} {{ r.facts.electronics ?? r.facts.boardName ?? "" }} {{ r.facts.firmwareVersion?.value ?? "" }}
				</v-expansion-panel-title>
				<v-expansion-panel-text>
					<div v-for="(s, j) in r.sections" :key="j" class="mb-2">
						<div class="text-subtitle-2">{{ s.name || t("report.header") }}</div>
						<pre class="raw">{{ s.lines.map((l) => l.raw).join("\n") }}</pre>
					</div>
				</v-expansion-panel-text>
			</v-expansion-panel>
			<v-expansion-panel v-if="decoded.preamble">
				<v-expansion-panel-title>{{ t("report.other") }}</v-expansion-panel-title>
				<v-expansion-panel-text><pre class="raw">{{ decoded.preamble }}</pre></v-expansion-panel-text>
			</v-expansion-panel>
		</v-expansion-panels>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

import { boardLabel } from "../model/exporter";
import { allFindings } from "../model/findings";
import type { Decoded } from "../model/parse";
import CrashDetails from "./CrashDetails.vue";
import FindingsList from "./FindingsList.vue";
import LinesView from "./LinesView.vue";
import { t } from "./useT";

const props = defineProps<{ decoded: Decoded }>();
const view = ref<"findings" | "lines">("findings");
const findings = computed(() => allFindings(props.decoded));
const incomplete = computed(() => props.decoded.reports.filter((r) => r.missing.length));
</script>

<style scoped>
.raw { white-space: pre-wrap; word-break: break-all; font-size: 0.8rem; }
</style>
