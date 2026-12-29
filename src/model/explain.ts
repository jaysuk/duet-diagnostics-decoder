/**
 * Line-by-line explanations: which kind of M122 line this is, and which figures in it can be explained.
 * Pure. The words live in en.json under `lines.<key>`: `what` for the line, one entry per part name.
 * A line no rule knows returns null, so the view can say so instead of guessing.
 *
 * Printed by (RRF) RepRap/Platform/Tasks/Heap/MassStorage/Move/DriveMovement/DDARing/RawMove/Heat/GCodeBuffer/
 * CanInterface/Network/WiFiInterface/GmacInterface/DataTransfer/SbcInterface `Diagnostics`, and (Duet3Expansion)
 * CommandProcessor diagnostics parts, Move, StepTimer, Heat, CanInterface, ScanningSensorHandler; DSF DiagnosticsProvider.
 */
type Part = [name: string, re: RegExp];
interface Rule { key: string; re: RegExp; section?: RegExp; parts?: Array<Part> }

export interface LineExplanation {
	key: string;
	/** Pieces of the line, as printed, each with the i18n key that explains it. */
	parts: Array<{ text: string; textKey: string }>;
}

/** Tasks created by RRF and Duet3Expansion that have a description; others get a general one. */
export const TASK_NAMES = ["NETWORK", "ETHERNET", "WIFI", "HEAT", "Move", "TMC", "CanSender", "CanReceiv", "CanRcv0", "CanRecv", "CanAsync", "CanClock", "MAIN", "IDLE", "USBD", "AIN", "SBC", "LASER", "DUEX", "ACCEL"];
const TASK = /([A-Za-z][\w ]*?)\(\d+,[^,()]+,[\d.]+%,\d+\)/g;

const minMax: Array<Part> = [["min", /min -?[\d.]+/], ["cur", /current -?[\d.]+/], ["max", /max -?[\d.]+/]];

export const LINE_RULES: Array<Rule> = [
	// Header and board identity
	{ key: "mainVersion", re: /^RepRapFirmware for .* version /, parts: [["version", /version \S+(?: \([^)]*\))?/], ["board", /running on .*?(?= \((?:standalone|SBC) mode\)|$)/], ["standalone", /standalone mode/], ["sbc", /SBC mode/]] },
	{ key: "boardVersion", re: /^Duet \S.*firmware version /, parts: [["chip", /\(RP2\w+\)/], ["version", /firmware version \S+(?: \([^)]*\))?/]] },
	{ key: "boardId", re: /^Board ID:/ },
	{ key: "bootloader", re: /^Bootloader/ },
	{ key: "boardStart", re: /^Diagnostics for board \d+/ },
	{ key: "outputBuffers", re: /^Used output buffers:/, parts: [["used", /\d+ of \d+/], ["max", /\d+ max/]] },
	{ key: "filters", re: /averaging filters/i },
	// RTOS
	{ key: "ram", re: /^RAM: static/, parts: [["static", /static \d+/], ["dynamic", /dynamic \d+/], ["recycled", /\d+ recycled/], ["never", /never used \d+/], ["stack", /free sys stack \d+/]] },
	{ key: "neverUsed", re: /^Never used RAM/, parts: [["never", /Never used RAM \d+/], ["stack", /free system stack \d+ words/]] },
	{ key: "staticRam", re: /^Static ram:/i },
	{ key: "dynamicRam", re: /^Dynamic ram:/i },
	{ key: "tasks", re: /^Tasks:/ },
	{ key: "mutexes", re: /^(?:Owned m|M)utexes:/ },
	// Platform
	{ key: "lastReset", re: /^Last reset /, parts: [["ago", /\d+:\d+:\d+ ago/], ["cause", /cause: .*/]] },
	{ key: "noSoftwareReset", re: /^Last software reset (?:data|details) not available/ },
	{ key: "softwareReset", re: /^Last software reset /, parts: [["when", /^Last software reset at \S+ \S+(?=,)/], ["user", /reason: User/], ["fault", /reason: (?!User)[^,]+/], ["spinning", /\w+ spinning/], ["ram", /available RAM \d+/], ["slot", /slot \d+/]] },
	{ key: "resetCode", re: /^Software reset code /, parts: [["code", /code 0x\w+/], ["registers", /(?:HFSR|ICSR) .*SP 0x\w+/], ["task", /Task \S+/], ["stack", /Freestk .*/]] },
	{ key: "stackDump", re: /^Stack:/ },
	{ key: "errorStatus", re: /^Error status:/ },
	{ key: "auxErrors", re: /^Aux\d+ errors/ },
	{ key: "mcuTemp", re: /^MCU temperature:/, parts: minMax },
	{ key: "vin", re: /^(?:Supply|VIN) voltage:/, parts: [...minMax, ["under", /under voltage events: \d+/], ["over", /over voltage events: \d+/], ["good", /power good: \w+/]] },
	{ key: "v12", re: /^(?:12V rail|V12) voltage:/, parts: [...minMax, ["under", /under voltage events: \d+/]] },
	{ key: "heap", re: /^Heap /, parts: [["handles", /handles allocated\/used \d+\/\d+/], ["memory", /heap memory allocated\/used\/recyclable [\d/]+/], ["gc", /gc cycles \d+/]] },
	{ key: "events", re: /^Events: / },
	{ key: "dateTime", re: /^Date\/time:/ },
	{ key: "networkLoop", section: /network/i, re: /^Slowest loop:/, parts: [["slowest", /Slowest loop: [^;]+/], ["fastest", /fastest: .*/]] },
	{ key: "mainLoop", re: /^Slowest loop:/, parts: [["slowest", /Slowest loop: [^;]+/], ["fastest", /fastest: .*/]] },
	{ key: "cache", re: /^Cache data hit count/ },
	{ key: "i2c", re: /^I2C /, parts: [["naks", /naks? (?:errors )?\d+/], ["contentions", /contentions \d+/], ["timeouts", /send timeouts .*?finishTimeouts \d+/], ["resets", /(?:resets|bus recoveries) \d+/]] },
	// Storage
	{ key: "freeFiles", re: /^Free file entries:/ },
	{ key: "sdSpeed", re: /^SD card \d+ (?:not )?detected/, parts: [["speed", /requested\/actual speed: \S+/]] },
	{ key: "sdTimes", re: /^SD card longest read time/, parts: [["read", /read time [\d.]+ms/], ["write", /write time [\d.]+ms/], ["retries", /max retries \d+/], ["sectors", /sectors read\/written \S+/]] },
	// Filament sensors come before drivers: both print "Driver N:"
	{ key: "filamentTiming", re: /^Interrupt \S+ to \S+, poll/ },
	{ key: "filament", re: /^(?:Driver|Extruder) \d+(?: sensor)?: .*\berrs: frame/, parts: [["none", /no data received/], ["pos", /pos -?[\d.]+/], ["frame", /frame \d+/], ["parity", /parity \d+/], ["ovrun", /ovrun \d+/], ["pol", /pol \d+/], ["ovdue", /ovdue \d+/]] },
	{ key: "filament", re: /^(?:Driver|Extruder) \d+(?: sensor)?: no data received/, parts: [["none", /no data received/]] },
	{ key: "filamentSwitch", re: /^Driver \d+: no filament$/ },
	{ key: "filamentSwitch", section: /filament/i, re: /^Driver \d+: ok$/ },
	{ key: "filamentNone", re: /^Integrated filament monitor/ },
	// Move
	{ key: "move", re: /^(?:DMs created \d+, )?segments created/i, parts: [["segments", /segments created \d+/i], ["wait", /maxWait \d+ms/], ["comp", /bed comp(?:ensation)? in use: [^,]+/], ["offset", /height map offset -?[\d.]+/], ["hiccups", /hiccups added [^,]+/], ["late", /max steps late -?\d+/], ["ebf", /ebfmin .*/]] },
	{ key: "boardMove", re: /^Moves scheduled/, parts: [["scheduled", /Moves scheduled \d+/], ["hiccups", /hiccups [^,]+/], ["segments", /segs \d+/], ["errors", /step errors .*?\)/], ["late", /maxLate -?\d+/], ["prep", /maxPrep \d+/], ["ebf", /ebfmin .*/]] },
	{ key: "positions", re: /^(?:Drive|Pos) req\/act\/dcf/, parts: [["delta", /deltaV\/deltaA/]] },
	{ key: "position", re: /^\d+: -?[\d.]+\/-?\d+\/-?[\d.]+/, parts: [["triple", /-?[\d.]+\/-?\d+\/-?[\d.]+/], ["delta", / -?[\d.]+\/-?[\d.]+$/]] },
	{ key: "stepInterrupt", re: /step interrupt (?:due|scheduled)/i, section: /^(?!$)/ },
	{ key: "driverEmpty", re: /^Driver \d+:$/ },
	{
		key: "driver", re: /^Driver \d+:/, parts: [
			["pos", /\bpos -?\d+(?=,)/], ["steps", /[\d.]+ steps\/mm/], ["absent", /not present/], ["ok", /\bok\b/], ["standstill", /standstill/],
			["short", /phase \w short[^,]*/], ["open", /phase \w may be disconnected|open load[^,]*/], ["hot", /over ?temperature[^,]*/], ["stalled", /\bstall(?:ed)?\b/],
			["chip", /\b(?:5160|2209|2240|2208|2660)(?=,|$)|\bstepdir\b/], ["sg", /SG min (?:n\/a|\d+)/], ["temp", /temp [\d.]+\s?°?C/], ["mspos", /mspos \d+/],
			["rwErrors", /r\/w errs \d+\/\d+/], ["readErrors", /read errors \d+/], ["writeErrors", /write errors \d+/], ["ifcnt", /ifcnt \d+/],
			["reads", /reads\/writes \d+\/\d+|reads \d+, writes \d+/], ["timeouts", /timeouts \d+/], ["dma", /DMA err(?:or)?s \d+/], ["cc", /CC err(?:or)?s \d+/],
			["failedOp", /failedOp 0x\w+/], ["done", /steps req \d+ done \d+/],
		],
	},
	{ key: "phaseStep", re: /^Phase step loop/ },
	// DDA rings
	{ key: "ring", re: /^Scheduled moves/, parts: [["scheduled", /Scheduled moves \d+/], ["completed", /completed \d+/], ["hiccups", /hiccups \d+/], ["stepErrors", /stepErrors \d+/], ["la", /LaErrors \d+/], ["underruns", /Underruns \[[^\]]*\]/], ["cdda", /CDDA state -?\d+/]] },
	{ key: "shaping", re: /^Moves shaped first try/ },
	{ key: "segmentsLeft", re: /^(?:Q\d+ )?segments left/i, parts: [["left", /segments left \d+/i], ["axes", /axes\/extruders owned \w+/], ["drives", /drives owned \w+/]] },
	{ key: "codeQueue", re: /^Code queue / },
	// Heat
	{ key: "heaters", re: /^Bed heaters/, parts: [["bed", /Bed heaters [^,]+/], ["chamber", /chamber heaters[^,]*/], ["ordering", /ordering errs \d+/]] },
	{ key: "heaterOn", re: /^Heater \d+ is on/, parts: [["accum", /I-accum = -?[\d.]+/]] },
	{ key: "sensorsBroadcast", re: /^Last sensors broadcast/, parts: [["which", /broadcast 0x\w+/], ["found", /found \d+/], ["ago", /\d+ ticks ago/], ["ordering", /\d+ ordering errs/], ["loop", /loop time \d+/]] },
	// G-code channels
	{ key: "locks", re: /^Movement locks? held by/ },
	{ key: "channel", re: /^(?:HTTP|Telnet|File2?|USB2?|Aux2?|Trigger|Queue2?|LCD|SBC|Daemon|Autopause)\*? is /, parts: [["binary", /^\w+\*/], ["idle", /is idle/], ["ready", /is ready with ".*?"/], ["doing", /is doing ".*"/], ["states", /in state\(s\)[\d ]*\d/], ["macro", /running macro/]] },
	// CAN
	{ key: "canUnused", re: /^Bus \d+: .*disabled$/ },
	{ key: "canCounts", re: /^(?:Bus \d+: .*?)?Messages queued/i, parts: [["bus", /^Bus \d+: [^,]+/], ["queued", /messages queued \d+/i], ["received", /received \d+/], ["lost", /lost \d+/], ["ignored", /ignored \d+/], ["errs", /errs \d+/], ["boc", /boc \d+/]] },
	{ key: "canWait", re: /^Longest wait/, parts: [["wait", /Longest wait \d+ms/], ["type", /reply type \d+/], ["sync", /peak Tx sync delay \d+/], ["buffers", /free buffers \d+ \(min \d+\)/], ["ts", /ts \d+\/\d+\/\d+/], ["timeouts", /Tx timeouts [\d,]+/], ["cancelled", /last cancelled .*/]] },
	{ key: "canTimeouts", re: /^Tx timeouts/, parts: [["timeouts", /Tx timeouts [\d,]+/], ["cancelled", /last cancelled .*/]] },
	{ key: "boardCan", re: /^CAN messages queued/, parts: [["queued", /messages queued \d+/], ["timeouts", /send timeouts \d+/], ["received", /received \d+/], ["lost", /lost \d+/], ["ignored", /ignored \d+/], ["errs", /errs \d+/], ["boc", /boc \d+/], ["buffers", /free buffers \d+, min \d+/], ["starve", /rx starve \d+/], ["reg", /error reg \w+/]] },
	{ key: "boardMotion", re: /^dup \d+/, parts: [["dup", /dup \d+/], ["oos", /oos [\d/]+/], ["undocumented", /bm \d+, wbm \d+/], ["delay", /rxMotionDelay \d+/], ["adv", /adv -?\d+\/-?\d+/]] },
	{ key: "connection", re: /^Connection timeout/, parts: [["timeout", /timeout \d+s/], ["losses", /sync losses \d+/], ["shutdowns", /timeout shutdowns \d+/]] },
	{ key: "clockSync", re: /^(?:Sync err accum|Peak sync jitter)/, parts: [["accum", /err accum -?\d+/], ["jitter", /jitter -?\d+\/-?\d+/], ["delay", /(?:peak Rx (?:sync )?delay|min\/max Rx delay) [\d/]+/], ["resyncs", /resyncs \d+\/\d+/], ["interrupt", /(?:no timer interrupt scheduled|next (?:timer|step) interrupt due).*/]] },
	{ key: "stepInterrupt", re: /step interrupt (?:due|scheduled)/i },
	// Sensors on expansion boards
	{ key: "accelerometer", re: /^Accelerometer:/ },
	{ key: "inductive", re: /^Inductive sensor:/ },
	// Network
	{ key: "responders", re: /^Responder states:/ },
	{ key: "httpSessions", re: /^HTTP sessions:/ },
	{ key: "multicast", re: /^Responder is / },
	{ key: "ethErrors", re: /^Error counts:/ },
	{ key: "sockets", re: /^Socket states:/ },
	{ key: "ethState", re: /^Interface state active, link/ },
	{ key: "netState", re: /^Interface state/ },
	{ key: "uploads", re: /^Uploads\/Errors:/ },
	{ key: "wifiModule", re: /^(?:Wi-?Fi )?Module is /i },
	{ key: "wifiFailed", re: /^Failed messages:/, parts: [["pending", /pending \d+/], ["notrdy", /notrdy \d+/], ["noresp", /noresp \d+/]] },
	{ key: "wifiHeader", re: /^Bad header:/ },
	{ key: "wifiFirmware", re: /^Firmware version / },
	{ key: "wifiReset", re: /^Module reset reason:/, parts: [["reason", /reason: [^,]+/], ["vcc", /Vcc [\d.]+/], ["flash", /flash size \d+/], ["heap", /free heap \d+/]] },
	{ key: "mac", re: /^MAC address/ },
	{ key: "ip", re: /^IP address/ },
	{ key: "wifiSignal", re: /^Signal strength/, parts: [["signal", /-?\d+dBm/], ["channel", /channel \d+/], ["mode", /mode [^,]+/], ["reconnections", /reconnections \d+/]] },
	{ key: "wifiClock", re: /^Clock register/ },
	// SBC link and Duet Control Server
	{ key: "sbcTransfer", re: /^Transfer state:/, parts: [["failed", /failed transfers: \d+/], ["checksum", /checksum errors: \d+/]] },
	{ key: "sbcSeq", re: /^RX\/TX seq numbers:/ },
	{ key: "sbcSpi", re: /^SPI underruns/ },
	{ key: "sbcState", re: /^State: \d+, disconnects/, parts: [["disconnects", /disconnects: \d+/], ["timeouts", /timeouts: \d+ total, \d+ by SBC/], ["iap", /IAP RAM available \w+/]] },
	{ key: "sbcBuffer", re: /^Buffer RX\/TX:/, parts: [["files", /open files: \d+/]] },
	{ key: "dcsVersion", re: /^Duet Control Server version/ },
	{ key: "dcsChannel", re: /^(?:HTTP|Telnet|File2?|USB2?|Aux2?|Trigger|Queue2?|LCD|SBC|Daemon|Autopause|Unknown)(?:\+\w+)?:$/ },
	{ key: "dcsActivity", re: /^>+ / },
	{ key: "dcsBuffered", re: /^Buffered codes?:/ },
	{ key: "dcsBufferSpace", re: /^Code buffer space:/ },
	{ key: "dcsSpi", re: /^Configured SPI speed:/, parts: [["speed", /speed: \d+Hz/], ["glitches", /TfrRdy pin glitches: \d+/], ["missed", /missed edges: \d+/]] },
	{ key: "dcsTransfers", re: /^Full transfers per second:/, parts: [["rate", /per second: [\d.]+/], ["gap", /max time between full transfers: [\d.]+ms/], ["pin", /max pin wait times: \S+/]] },
	{ key: "dcsCodes", re: /^Codes per second:/ },
	{ key: "dcsMax", re: /^Maximum length of RX\/TX/ },
	// DueX expansion on Duet 2
	{ key: "duex", re: /^Read count/ },
	{ key: "macroError", re: /^Error in (?:start-up file )?macro line/ },
	{ key: "header", re: /^=/ },
];

export function explainLine(text: string, section = ""): LineExplanation | null {
	const rule = LINE_RULES.find((r) => r.re.test(text) && (!r.section || r.section.test(section)));
	if (!rule) return null;
	if (rule.key === "tasks") {
		return {
			key: rule.key,
			parts: [...text.replace(/^Tasks:\s*/, "").matchAll(TASK)].map((m) => ({ text: m[0], textKey: `tasks.${TASK_NAMES.includes(m[1]) ? m[1] : "other"}` })),
		};
	}
	const parts = (rule.parts ?? []).flatMap(([name, re]) => {
		const m = text.match(re);
		return m ? [{ text: m[0].trim(), textKey: `lines.${rule.key}.${name}` }] : [];
	});
	return { key: rule.key, parts };
}

const SECTIONS: Array<[string, RegExp]> = [
	["header", /^Diagnostics/i], ["ring", /^DDARing/i], ["rtos", /^RTOS/i], ["platform", /^Platform/i], ["storage", /^Storage/i], ["move", /^Move/i], ["heat", /^Heat/i],
	["gcodes", /^GCodes/i], ["filament", /^Filament/i], ["can", /^CAN/], ["multicast", /^Multicast/i], ["network", /^Network/i], ["ethernet", /Ethernet/i],
	["wifi", /^Wi-?Fi/i], ["sbc", /^SBC/i], ["dcs", /^Duet Control Server/i], ["duex", /^DueX/i],
];
export const SECTION_KEYS = SECTIONS.map(([key]) => key);

export function sectionKey(name: string): string | null {
	return SECTIONS.find(([, re]) => re.test(name))?.[0] ?? null;
}
