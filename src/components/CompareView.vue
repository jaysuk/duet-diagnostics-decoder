<template>
	<div>
		<h3 class="text-subtitle-1 mb-2">{{ t("compare.title") }}</h3>
		<v-alert type="info" variant="tonal" density="compact" class="mb-3">{{ t("compare.note") }}</v-alert>
		<div v-for="b in result.boards" :key="b.board ?? 0" class="mb-4">
			<div class="text-subtitle-2">{{ boardLabel(b.board, t) }}</div>
			<v-alert v-if="b.onlyIn" type="info" variant="tonal" density="compact">{{ t(`compare.only.${b.onlyIn}`) }}</v-alert>
			<v-alert v-if="b.reset" type="warning" variant="tonal" density="compact" class="mb-1">{{ t("compare.reset") }}</v-alert>
			<v-alert v-if="b.firmwareChanged" type="warning" variant="tonal" density="compact" class="mb-1">{{ t("compare.firmware") }}</v-alert>
			<v-table v-if="b.changes.length" density="compact">
				<thead><tr><th>{{ t("compare.item") }}</th><th>{{ t("compare.before") }}</th><th>{{ t("compare.after") }}</th></tr></thead>
				<tbody>
					<tr v-for="c in b.changes" :key="c.key">
						<td>
							{{ t(`compare.fields.${c.key}`) }}
							<div v-if="c.kind === 'sinceRead'" class="text-caption text-medium-emphasis">{{ t("compare.sinceRead") }}</div>
							<div v-if="c.delta !== undefined" class="text-caption">{{ t("compare.delta", { delta: c.delta }) }}</div>
						</td>
						<td>{{ c.before ?? "-" }}</td>
						<td>{{ c.after ?? "-" }}</td>
					</tr>
				</tbody>
			</v-table>
			<div v-else-if="!b.onlyIn" class="text-medium-emphasis">{{ t("compare.same") }}</div>
		</div>
		<h4 class="text-subtitle-2">{{ t("compare.newFindings", { count: result.newFindings.length }) }}</h4>
		<FindingsList v-if="result.newFindings.length" :findings="result.newFindings" />
		<h4 class="text-subtitle-2 mt-3">{{ t("compare.resolved", { count: result.resolved.length }) }}</h4>
		<FindingsList v-if="result.resolved.length" :findings="result.resolved" />
	</div>
</template>

<script setup lang="ts">
import type { Comparison } from "../model/compare";
import { boardLabel } from "../model/exporter";
import FindingsList from "./FindingsList.vue";
import { t } from "./useT";

defineProps<{ result: Comparison }>();
</script>
