<template>
	<v-card variant="flat" class="fill-height">
		<v-card-title class="text-subtitle-1">{{ t("widget.title") }}</v-card-title>
		<v-card-text>
			<template v-if="latest">
				<div v-for="level in LEVEL_ORDER" :key="level" class="d-flex align-center ga-2">
					<v-icon :icon="LEVEL_STYLE[level].icon" :color="LEVEL_STYLE[level].color" size="small" />
					<span>{{ t(`levels.${level}`) }}: {{ latest.counts[level] }}</span>
				</div>
				<div class="text-caption mt-2">{{ t("widget.when", { time: new Date(latest.time).toLocaleString() }) }}</div>
			</template>
			<div v-else>{{ t("widget.empty") }}</div>
			<v-btn class="mt-2" variant="tonal" size="small" :to="ROUTE_PATH">{{ t("widget.open") }}</v-btn>
		</v-card-text>
	</v-card>
</template>

<script setup lang="ts">
import { ROUTE_PATH } from "../model/constants";
import { LEVEL_ORDER } from "../model/findings";
import { latest } from "../model/session";
import { LEVEL_STYLE } from "./levels";
import { t } from "./useT";
</script>
