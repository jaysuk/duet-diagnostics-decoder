/**
 * SYNTHETIC M122 samples, assembled from the format strings in RepRapFirmware (3.7-dev), Duet3Expansion,
 * the STM32 port and DuetSoftwareFramework. None of them came from a real machine.
 */
const DRIVER = (i: number, status = "standstill") => `Driver ${i}: ${status}, SG min 0, mspos 8, reads 40312, writes 11 timeouts 0`;

export const MB6HC_STANDALONE = `=== Diagnostics ===
RepRapFirmware for Duet 3 MB6HC version 3.6.0 (2025-09-01 10:00:00) running on Duet 3 MB6HC v1.02 or 1.02a (standalone mode)
Board ID: 08DJM-956BA-NA3TN-6J1DA-3SN6T-12W2R
Used output buffers: 1 of 40 (13 max)
=== RTOS ===
RAM: static 122840, dynamic 100256 (7460 recycled), never used 112060, free sys stack 2048
Tasks: NETWORK(1,ready,30.1%,206) ACCEL(3,nWait 5,0.0%,349) HEAT(3,nWait 6,0.1%,326) Move(4,nWait 6,0.0%,240) MAIN(1,running,67.0%,447) IDLE(0,ready,0.2%,30), total 100.0%
Mutexes: USB(MAIN)
=== Platform ===
Last reset 01:02:03 ago, cause: power up
Last software reset at 2026-10-01 09:00, reason: User, GCodes spinning, available RAM 100000, slot 1
Software reset code 0x0003 HFSR 0x00000000 CFSR 0x00000000 ICSR 0x00400000 BFAR 0xe000ed38 SP 0x00000000 Task MAIN Freestk 0 n/a
Error status: 0x00
MCU temperature: min 40.1, current 41.0, max 41.9
Supply voltage: min 24.0, current 24.2, max 24.4, under voltage events: 0, over voltage events: 0, power good: yes
12V rail voltage: min 12.0, current 12.1, max 12.2, under voltage events: 0
Heap OK, handles allocated/used 99/10, heap memory allocated/used/recyclable 2048/300/0, gc cycles 0
Events: 0 queued, 0 completed
Date/time: 2026-12-29 12:00:00
Slowest loop: 4.10ms; fastest: 0.05ms
=== Storage ===
Free file entries: 18
SD card 0 detected, requested/actual speed: 25.0/25.0MBytes/sec
SD card longest read time 3.2ms, write time 0.0ms, max retries 0, sectors read/written 100/0
=== Move ===
Segments created 0, maxWait 0ms, bed comp in use: none, height map offset 0.000, hiccups added 0/0 (0.00/0.00ms), max steps late 0, ebfmin 0.00, ebfmax 0.00
Drive req/act/dcf:
 0: 0.00/0/0.00
No step interrupt scheduled
${DRIVER(0)}
${DRIVER(1)}
${DRIVER(2)}
${DRIVER(3)}
${DRIVER(4)}
${DRIVER(5)}
=== DDARing 0 ===
Scheduled moves 10, completed 10, LaErrors 0, Underruns [0, 0]
Segments left 0, axes/extruders owned 0x00000000, drives owned 0x00000000
Code queue is empty
=== Heat ===
Bed heaters 0:[0], chamber heaters, ordering errs 0
=== GCodes ===
Movement locks held by null, null
HTTP is idle
File is idle
=== CAN ===
Messages queued 100, received 90, lost 0, errs 0, boc 0
Longest wait 2ms for reply type 4510, peak Tx sync delay 8, free buffers 37 (min 35), ts 100/99/0
Tx timeouts 0,0,0,0,0,0
=== Network ===
Slowest loop: 3.00ms; fastest: 0.02ms
Responder states: HTTP(0) HTTP(0) FTP(0) Telnet(0)
HTTP sessions: 1 of 8
= Ethernet =
Interface state: active
Error counts: 0 0 0 0 0 0
Socket states: 2 2 2 0`;

export const EXPANSION_TOOL = `Diagnostics for board 121:
Duet TOOL1LC rev 1.1 or later firmware version 3.6.0 (2025-09-01 10:00:00)
Bootloader ID: SAMC21 bootloader version 2.9
All averaging filters OK
Never used RAM 4200, free system stack 130 words
Tasks: CanAsync(5,nWait 4,0.0%,63) HEAT(3,nWait 6,0.3%,135) Move(4,nWait 6,0.1%,120) MAIN(1,running,93.0%,350), total 100.0%
Owned mutexes:
Last reset 01:02:00 ago, cause: power up or brownout
Last software reset data not available
Moves scheduled 100, hiccups 0 (0.00/0.00ms), segs 12, step errors 0 (types 0x0), maxLate 0 maxPrep 0
VIN voltage: min 23.9, current 24.1, max 24.3
MCU temperature: min 35.0\u00b0C, current 36.0\u00b0C, max 36.5\u00b0C
Driver 0: pos 0, 420.0 steps/mm, standstill, SG min 0, r/w errs 0/0, ifcnt 5, reads/writes 10/1, timeouts 0, DMA errs 0, CC errs 0
CAN messages queued 500, send timeouts 0, received 480, lost 0, ignored 0, errs 0, boc 0, free buffers 37, min 36, error reg 0
dup 0, oos 0/0/0/0, rxMotionDelay 0
Connection timeout 10s, sync losses 0, timeout shutdowns 0`;

export const MB6HC_SBC = MB6HC_STANDALONE
	.replace("(standalone mode)", "(SBC mode)")
	.replace(/=== Network ===[\s\S]*$/, `=== SBC interface ===
Connected over SPI
Transfer state: 5, failed transfers: 0, checksum errors: 0
RX/TX seq numbers: 100/100
SPI underruns 0, overruns 0
State: 5, disconnects: 0, timeouts: 0 total, 0 by SBC, IAP RAM available 0x22000
Buffer RX/TX: 0/0-0, open files: 0
=== Duet Control Server ===
Duet Control Server version 3.6.0 (2025-09-01 10:00:00, 64-bit)
HTTP:
Buffered codes: 0 bytes total
Configured SPI speed: 8000000Hz, TfrRdy pin glitches: 0, missed edges: 0
Full transfers per second: 40.00, max time between full transfers: 20.0ms, max pin wait times: 2.0ms/1.0ms
Codes per second: 1.00
Maximum length of RX/TX data transfers: 1000/1000`);

export const DUET2_WIFI = `=== Diagnostics ===
RepRapFirmware for Duet 2 WiFi/Ethernet version 3.5.4 (2025-03-01 10:00:00) running on Duet WiFi 1.02 or later + DueX5 (standalone mode)
Board ID: 08DGM-956DA-NA3TN-6J1D0-3SD6M-9T2UD
Used output buffers: 3 of 26 (11 max)
=== RTOS ===
Static ram: 23876
Dynamic ram: 79068 of which 5000 recycled
Never used RAM 25000, free system stack 200 words
Tasks: NETWORK(1,ready,10.0%,209) MAIN(1,running,89.0%,500), total 99.0%
=== Platform ===
Last reset 00:10:00 ago, cause: software
Error status: 0x00
MCU temperature: min 30.0, current 31.0, max 32.0
Supply voltage: min 23.8, current 24.1, max 24.3, under voltage events: 0, over voltage events: 0, power good: yes
Driver 0: standstill, SG min 0
Driver 1: standstill, SG min 1023
Driver 5: not present
=== Storage ===
Free file entries: 9
SD card 0 detected, interface speed: 20.0MBytes/sec
SD card longest read time 5.0ms, write time 0.0ms, max retries 0
=== Move ===
DMs created 83, segments created 27, maxWait 345ms, bed compensation in use: mesh, height map offset 0.000
=== DDARing 0 ===
Scheduled moves 100, completed 100, hiccups 0, stepErrors 0, LaErrors 0, Underruns [0, 0, 0], CDDA state -1
=== Heat ===
Bed heaters 0, chamber heaters -1, ordering errs 0
=== GCodes ===
=== Network ===
Slowest loop: 15.00ms; fastest: 0.00ms
Responder states: HTTP(0) FTP(0) Telnet(0)
HTTP sessions: 1 of 8
=== WiFi ===
Interface state: active
Module is connected to access point
Failed messages: pending 0, notrdy 0, noresp 0
Firmware version 2.1.0
MAC address 84:f3:eb:12:34:56
Module reset reason: Power up, Vcc 3.34, flash size 4194304, free heap 24000
IP address 192.168.1.77
Signal strength -52dBm, channel 6, mode 802.11n, reconnections 0
Clock register 00002002
Socket states: 4 0 0 0 0`;

export const MINI = MB6HC_STANDALONE
	.replace("RepRapFirmware for Duet 3 MB6HC version", "RepRapFirmware for Duet 3 Mini 5+ version")
	.replace("Duet 3 MB6HC v1.02 or 1.02a", "Duet 3 Mini 5+ WiFi 1.04 or later")
	.replace(/Driver (\d+): standstill, SG min 0, mspos 8, reads 40312, writes 11 timeouts 0/g, "Driver $1: standstill, SG min n/a, r/w errs 0/0, ifcnt 3, reads/writes 1/1, timeouts 0, DMA errs 0, CC errs 0");

export const STM32 = `=== Diagnostics ===
RepRapFirmware for STM32 (BTT Octopus Pro) version 3.6.0 (2025-09-01 10:00:00) running on Octopus Pro (standalone mode)
Used output buffers: 1 of 40 (9 max)
=== RTOS ===
RAM: static 40000, dynamic 60000 (100 recycled), never used 90000, free sys stack 180
Tasks: NETWORK(1,ready,5.0%,200) MAIN(1,running,94.0%,300), total 99.0%
CCMRam: static: 100 dynamic: 200 free: 300
=== Platform ===
Last reset 00:00:40 ago, cause: power on/off
Last software reset details not available
Error status: 0x00
MCU temperature: min 33.0, current 35.0, max 36.0
Date/time: not set
Slowest loop: 2.00ms; fastest: 0.01ms
=== Storage ===
Free file entries: 20
SD card 0 detected, requested/actual speed: 25.0/22.5MBytes/sec
SD card longest read time 2.0ms, write time 0.0ms, max retries 0, sectors read/written 10/0
=== Move ===
Segments created 0, maxWait 0ms, bed comp in use: none, height map offset 0.000, hiccups added 0/0 (0.00/0.00ms), max steps late 0, ebfmin 0.00, ebfmax 0.00
Driver 0: ok, SG min n/a, r/w errs 0/0, ifcnt 1, reads/writes 2/2, timeouts 0, DMA errs 0, CC errs 0
=== DDARing 0 ===
Scheduled moves 0, completed 0, LaErrors 0, Underruns [0, 0]
=== Heat ===
Bed heaters, chamber heaters, ordering errs 0
=== GCodes ===
Movement locks held by null
=== CAN ===
Bus 0: interface CAN1, disabled`;

/** A mainboard report with one of each fault. */
export const FAULTY = MB6HC_STANDALONE
	.replace("cause: power up", "cause: watchdog")
	.replace("reason: User, GCodes spinning", "reason: StuckInSpinLoop, Move spinning")
	.replace("2026-10-01 09:00", "2026-12-29 11:00")
	.replace("Error status: 0x00", "Error status: 0x14")
	.replace("under voltage events: 0, over voltage events: 0, power good: yes", "under voltage events: 3, over voltage events: 1, power good: no")
	.replace("never used 112060", "never used 500")
	.replace("MAIN(1,running,67.0%,447)", "MAIN(1,running,67.0%,0)")
	.replace("(13 max)", "(40 max)")
	.replace("max retries 0", "max retries 3")
	.replace("hiccups added 0/0", "hiccups added 2/1")
	.replace("Driver 0: standstill", "Driver 0: phase A short to ground, standstill")
	.replace("Driver 1: standstill", "Driver 1: over temperature warning, phase A may be disconnected")
	.replace("Driver 2: standstill", "Driver 2: over temperature shutdown, phase B may be disconnected, standstill")
	.replace("Driver 3: standstill, SG min 0, mspos 8, reads 40312, writes 11 timeouts 0", "Driver 3: standstill, SG min 0, mspos 8, reads 40312, writes 11 timeouts 7")
	.replace("LaErrors 0, Underruns [0, 0]", "LaErrors 2, Underruns [1, 4]")
	.replace("lost 0, errs 0, boc 0", "lost 5, errs 2, boc 1")
	.replace("Tx timeouts 0,0,0,0,0,0", "Tx timeouts 0,4,0,0,0,0")
	.replace("Used output buffers", "Error in macro line 4 while starting up: unknown code\nUsed output buffers");
