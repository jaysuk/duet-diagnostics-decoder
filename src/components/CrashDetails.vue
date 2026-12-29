<template>
	<v-card v-for="c in crashes" :key="c.id" variant="outlined" class="mb-4" data-test="crash">
		<v-card-title class="text-subtitle-1 font-weight-bold text-wrap">{{ t("crash.title") }}: {{ c.board }}</v-card-title>
		<v-card-text>
			<p class="mb-2">{{ c.when }}</p>
			<dl>
				<div v-for="(r, i) in c.rows" :key="i" class="part">
					<dt>{{ t(r.label) }}<br><code class="raw">{{ r.value }}</code></dt>
					<dd>{{ t(r.text, r.params) }}</dd>
				</div>
			</dl>
			<p v-if="c.hasAddresses" class="mt-3 mb-0">{{ t("crash.addressNote", { version: c.version }) }}</p>
		</v-card-text>
	</v-card>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { crashRows } from "../model/crash";
import { boardLabel } from "../model/exporter";
import type { Decoded } from "../model/parse";
import { t } from "./useT";

const props = defineProps<{ decoded: Decoded }>();
const crashes = computed(() => props.decoded.reports.flatMap((r, id) => {
	const c = r.facts.crash;
	if (!c) return [];
	const when = r.facts.softwareReset?.when;
	return [{
		id, board: boardLabel(r.address, t), rows: crashRows(c), version: r.facts.firmwareVersion?.value ?? "?",
		when: when && !c.partial ? t("crash.when", { when }) : t("crash.whenUnknown"), hasAddresses: !!(c.frame || c.assert),
	}];
}));
</script>

<style scoped>
.raw { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.85rem; }
.part { display: flex; flex-wrap: wrap; column-gap: 0.75rem; padding: 6px 0; border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); }
dt { flex: 0 1 15rem; }
dd { flex: 1 1 14rem; margin: 0; }
</style>
