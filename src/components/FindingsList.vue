<template>
	<div>
		<div class="d-flex flex-wrap ga-2 mb-3">
			<v-chip v-for="level in LEVEL_ORDER" :key="level" :color="LEVEL_STYLE[level].color" variant="tonal">
				<v-icon start :icon="LEVEL_STYLE[level].icon" />
				{{ t(`levels.${level}`) }}: {{ counts[level] }}
			</v-chip>
		</div>
		<v-alert v-if="!findings.length" type="info" variant="tonal">{{ t("findings.none") }}</v-alert>
		<v-expansion-panels v-else multiple variant="accordion">
			<v-expansion-panel v-for="f in findings" :key="f.id">
				<v-expansion-panel-title>
					<v-icon :icon="LEVEL_STYLE[f.level].icon" :color="LEVEL_STYLE[f.level].color" class="me-2" />
					<span><strong>{{ t(`levels.${f.level}`) }}</strong> &middot; {{ boardLabel(f.board, t) }} &middot; {{ t(`findings.${f.code}.title`, f.params) }}</span>
				</v-expansion-panel-title>
				<v-expansion-panel-text>
					<template v-if="f.seen">
						<div class="text-subtitle-2">{{ t("findings.seen") }}</div>
						<pre class="raw mb-2">{{ f.seen }}</pre>
					</template>
					<div class="text-subtitle-2">{{ t("findings.means") }}</div>
					<p class="mb-2">{{ t(`findings.${f.code}.means`, f.params) }}</p>
					<div class="text-subtitle-2">{{ t("findings.try") }}</div>
					<p>{{ t(`findings.${f.code}.try`, f.params) }}</p>
				</v-expansion-panel-text>
			</v-expansion-panel>
		</v-expansion-panels>
	</div>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { boardLabel } from "../model/exporter";
import { countByLevel, type Finding, LEVEL_ORDER } from "../model/findings";
import { LEVEL_STYLE } from "./levels";
import { t } from "./useT";

const props = defineProps<{ findings: Array<Finding> }>();
const counts = computed(() => countByLevel(props.findings));
</script>

<style scoped>
.raw { white-space: pre-wrap; word-break: break-all; font-size: 0.8rem; }
</style>
