/**
 * Diagnostics Decoder - entry point. Registers the page (Plugins, Diagnostics Decoder) and a small
 * widget, and tears everything down on unload. Loading the plugin makes no machine request.
 */
import { registerEmbeddableComponent, registerPluginMessages, registerRoute, unregisterEmbeddableComponent, unregisterRoute } from "@/plugins";
import Events from "@/utils/events";
import { clearAnnouncedUpdate, installErrorCapture } from "dwc-plugin-runtime";

import DecoderWidget from "./components/DecoderWidget.vue";
import DiagnosticsDecoder from "./components/DiagnosticsDecoder.vue";
import { EMBEDDABLE_ID, PLUGIN_ID, PLUGIN_MANIFEST_ID, ROUTE_PATH } from "./model/constants";
import { runUpdateCheck } from "./model/updateCheck";
import en from "./i18n/en.json";

registerPluginMessages(PLUGIN_ID, { en });

registerRoute(DiagnosticsDecoder, {
	Plugins: {
		DiagnosticsDecoder: {
			icon: "mdi-clipboard-pulse",
			caption: "plugins.diagnosticsDecoder.menuCaption",
			path: ROUTE_PATH,
		},
	},
});

registerEmbeddableComponent({
	id: EMBEDDABLE_ID,
	pluginId: PLUGIN_MANIFEST_ID,
	caption: "plugins.diagnosticsDecoder.widget.title",
	icon: "mdi-clipboard-pulse",
	component: DecoderWidget,
	defaultSize: { w: 4, h: 5 },
	machineMode: "any",
});

const uninstallErrorCapture = installErrorCapture();

setTimeout(() => { void runUpdateCheck({ notify: true }); }, 4000);

function onPluginUnloaded(id: string): void {
	if (id === PLUGIN_MANIFEST_ID) {
		unregisterRoute(ROUTE_PATH);
		unregisterEmbeddableComponent(EMBEDDABLE_ID);
		clearAnnouncedUpdate(PLUGIN_MANIFEST_ID);
		uninstallErrorCapture();
		Events.off("dwcPluginUnloaded", onPluginUnloaded);
	}
}
Events.on("dwcPluginUnloaded", onPluginUnloaded);
