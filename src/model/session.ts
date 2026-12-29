/** The latest capture of this browser session, shared by the page and the widget. Never sends anything. */
import { ref } from "vue";

import type { BoardCapture } from "./capture";
import type { Level } from "./findings";

export interface Latest {
	time: string;
	boards: Array<BoardCapture>;
	counts: Record<Level, number>;
}

export const latest = ref<Latest | null>(null);
