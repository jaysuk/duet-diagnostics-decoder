<template>
	<div>
		<p class="mb-3">{{ t("paste.intro") }}</p>
		<v-textarea v-model="text" :label="t('paste.label')" rows="8" variant="outlined" data-test="paste" class="paste" />
		<v-file-input :label="t('paste.file')" accept=".txt,.log,.md,text/*" prepend-icon="mdi-file-document" variant="outlined" density="compact" @update:model-value="openFile" />
		<v-alert v-if="error" type="error" variant="tonal" class="mb-3">{{ error }}</v-alert>
		<div class="d-flex flex-wrap ga-2">
			<v-btn color="primary" data-test="decode" :disabled="!text.trim()" @click="emit('decode', text)">{{ t("paste.decode") }}</v-btn>
			<v-btn variant="text" :disabled="!text" @click="text = ''">{{ t("paste.clear") }}</v-btn>
		</div>
	</div>
</template>

<script setup lang="ts">
import { ref } from "vue";

import { t } from "./useT";

const emit = defineEmits<{ decode: [text: string] }>();
const text = ref("");
const error = ref("");
const MAX_BYTES = 2 * 1024 * 1024;

async function openFile(value: File | Array<File> | null | undefined): Promise<void> {
	const file = Array.isArray(value) ? value[0] : value;
	if (!file) return;
	error.value = "";
	if (file.size > MAX_BYTES) { error.value = t("paste.tooBig"); return; }
	try {
		text.value = await file.text();
		emit("decode", text.value);
	} catch {
		error.value = t("paste.readFailed");
	}
}
</script>

<style scoped>
.paste :deep(textarea) { font-family: monospace; font-size: 0.8rem; }
</style>
