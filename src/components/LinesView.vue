<template>
	<div>
		<p class="mb-2">{{ t("lineView.intro") }}</p>
		<v-text-field v-model="search" :label="t('lineView.search')" prepend-inner-icon="mdi-magnify" density="compact" clearable hide-details class="mb-1" />
		<div class="d-flex flex-wrap ga-x-6">
			<v-switch v-model="expand" :label="t('lineView.expand')" color="primary" density="compact" hide-details />
			<v-switch v-model="only" :label="t('lineView.only')" color="primary" density="compact" hide-details />
		</div>
		<v-alert v-if="!boards.length" type="info" variant="tonal" class="mt-3">{{ t("lineView.none") }}</v-alert>
		<section v-for="b in boards" :key="b.id" class="mt-4">
			<h3 class="text-h6">{{ b.title }}</h3>
			<div v-for="s in b.sections" :key="s.id" class="mt-3">
				<h4 class="text-subtitle-1 font-weight-bold">{{ s.name }}</h4>
				<p v-if="s.about" class="text-body-2 mb-1">{{ s.about }}</p>
				<div v-for="l in s.lines" :key="l.id" class="line py-2">
					<component :is="l.parts.length ? 'details' : 'div'" :open="l.parts.length && expand ? true : undefined">
						<component :is="l.parts.length ? 'summary' : 'div'" :class="{ plain: !l.parts.length }">
							<code class="raw">{{ l.text }}</code>
							<div class="text-body-2 what" :class="{ 'font-italic': !l.known }">{{ l.what }}</div>
						</component>
						<dl class="parts text-body-2 mt-1">
							<div v-for="(p, i) in l.parts" :key="i" class="part">
								<dt><code class="raw">{{ p.text }}</code></dt>
								<dd>{{ p.means }}</dd>
							</div>
						</dl>
					</component>
					<div v-for="f in l.findings" :key="f.id" class="what mt-1">
						<v-icon size="small" :icon="LEVEL_STYLE[f.level].icon" :color="LEVEL_STYLE[f.level].color" class="me-1" />
						<span class="text-body-2"><strong>{{ t(`levels.${f.level}`) }}</strong>: {{ t(`findings.${f.code}.title`, f.params) }}</span>
					</div>
				</div>
			</div>
		</section>
	</div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";

import { explainLine, sectionKey } from "../model/explain";
import { boardLabel } from "../model/exporter";
import type { Finding } from "../model/findings";
import type { Decoded } from "../model/parse";
import { LEVEL_STYLE } from "./levels";
import { t } from "./useT";

const props = defineProps<{ decoded: Decoded; findings: Array<Finding> }>();
const search = ref<string | null>("");
const expand = ref(false);
const only = ref(false);

const all = computed(() => props.decoded.reports.map((r, i) => ({
	id: i,
	title: [boardLabel(r.address, t), r.facts.electronics ?? r.facts.boardName ?? "", r.facts.firmwareVersion?.value ?? ""].join(" ").trim(),
	sections: r.sections.map((s, j) => {
		const key = s.name ? sectionKey(s.name) : "header";
		return {
			id: j,
			name: s.name || t("report.header"),
			about: key ? t(`lineSections.${key}`) : "",
			lines: s.lines.map((l, id) => ({ id, text: l.text })).filter((l) => l.text && !l.text.startsWith("=")).map(({ id, text }) => {
				const e = explainLine(text, s.name);
				return {
					id, text, known: e !== null,
					what: e ? t(`lines.${e.key}.what`) : t("lineView.unknown"),
					parts: (e?.parts ?? []).map((p) => ({ text: p.text, means: t(p.textKey) })),
					// Info findings only repeat the figures already explained here.
					findings: props.findings.filter((f) => f.board === r.address && f.level !== "info" && f.seen === text),
				};
			}),
		};
	}),
})));

const boards = computed(() => {
	const q = (search.value ?? "").trim().toLowerCase();
	return all.value.map((b) => ({
		...b,
		sections: b.sections.map((s) => ({
			...s,
			lines: s.lines.filter((l) => (!only.value || l.findings.length) && (!q || `${l.text} ${l.what} ${l.parts.map((p) => p.means).join(" ")}`.toLowerCase().includes(q))),
		})).filter((s) => s.lines.length),
	})).filter((b) => b.sections.length);
});
</script>

<style scoped>
.raw { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 0.8rem; }
.line { border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity)); }
summary { cursor: pointer; }
.plain, .what, .parts { padding-inline-start: 1.1rem; }
summary .what { padding-inline-start: 1.1rem; }
.plain .what { padding-inline-start: 0; }
.part { display: flex; flex-wrap: wrap; column-gap: 0.75rem; padding: 3px 0; }
dt { flex: 0 1 15rem; }
dd { flex: 1 1 14rem; margin: 0; }
</style>
