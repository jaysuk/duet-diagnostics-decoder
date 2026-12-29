/** REAL reports from a healthy BTT Kraken (STM32H723) and SB2040 Pro Max on 3.7.1, 2026-12-29. Board ID, MAC and IP removed. */
export const KRAKEN_371 = `=== Diagnostics ===
RepRapFirmware for STM32H7 based Boards (kraken_h723) version 3.7.1+1 (2026-12-09 22:25) running on STM32H723 (standalone mode)
Board ID: REMOVED
Bootloader: kraken_h723 Boot loader IOMode:5 S:1 C:1 version 1.1.0
Used output buffers: 4 of 40 (32 max)
=== RTOS ===
RAM: static 51752, dynamic 135992 (604 recycled), never used 46164, free sys stack 166
Tasks: NETWORK(2,nWait 7,5.6%,233) LASER(5,nWait 7,0.0%,211) HEAT(3,nWait 6,0.0%,323) Move(4,nWait 6,0.0%,289) TMC51xx(4,nWait 6,17.8%,323) CanSender(5,nWait 7,0.0%,341) CanClock(7,delay,0.0%,324) CanRcv0(6,nWait 1,0.0%,719) FSWRITE(2,nWait 4,0.0%,83) MAIN(1,run,76.4%,1277) IDLE(0,ready,0.1%,25) USBD(3,blocked,0.0%,154), total 100.0%
Mutexes: WiFi(NETWORK)
=== Platform ===
Last reset 41:52:39 ago, cause: power on/off
Last software reset details not available
Error status: 0x00
MCU temperature: min 20.6, current 44.5, max 45.3
Supply voltage: min 24.0, current 24.0, max 24.0, under voltage events: 0, over voltage events: 0, power good: yes
Heap OK, handles allocated/used 99/59, heap memory allocated/used/recyclable 4096/2724/1072, gc cycles 2564
Events: 0 queued, 0 completed
Date/time: 2026-12-29 11:58:27
Slowest loop: 241.65ms; fastest: 0.04ms
=== Storage ===
Free file entries: 19
SD card 0 detected
SD card longest read time 3.7ms, write time 47.7ms, max retries 0, sectors read/written 943840/50022
=== Move ===
Segments created 0, maxWait 0ms, bed comp in use: none, height map offset 0.000, hiccups added 0/0 (0.00/0.00ms), max steps late 0, ebfmin 0.00, ebfmax 0.00
Drive req/act/dcf deltaV/deltaA:
 0: 0.00/0/0.00 0.00/0.00
 1: 0.00/0/0.00 0.00/0.00
 2: 0.00/0/0.00 0.00/0.00
31: 0.00/0/0.00 0.00/0.00
Next step interrupt due in 184 ticks, enabled
Driver 0: standstill 5160, SG min n/a, mspos 8, reads 26072, writes 17
Driver 1: standstill 5160, SG min n/a, mspos 8, reads 26072, writes 17
Driver 2: standstill 5160, SG min n/a, mspos 8, reads 26072, writes 17
Driver 3: standstill 5160, SG min n/a, mspos 8, reads 26072, writes 17
Driver 4: standstill 5160, SG min n/a, mspos 8, reads 26074, writes 15
Driver 5: standstill 5160, SG min n/a, mspos 8, reads 26074, writes 15
Driver 6: standstill 5160, SG min n/a, mspos 8, reads 26074, writes 15
Driver 7: standstill 5160, SG min n/a, mspos 8, reads 26074, writes 15
Driver 8: 
Driver 9: 
Driver 10: 
Driver 11: 
Phase step loop runtime (us): min=5726621, max=1, frequency (Hz): min=750000, max=0
=== DDARing 0 ===
Scheduled moves 0, completed 0, LaErrors 0, Underruns [0, 0]
Segments left 0, axes/extruders owned 0x80000003, drives owned 0x80000003
Code queue is empty
=== DDARing 1 ===
Scheduled moves 0, completed 0, LaErrors 0, Underruns [0, 0]
Segments left 0, axes/extruders owned 0x00000000, drives owned 0x00000000
Code queue is empty
=== Heat ===
Bed heaters 0:[0], chamber heaters 0:[2], ordering errs 0
Heater 1 is on, I-accum = 0.0
=== GCodes ===
Movement locks held by null, null
HTTP is idle
Telnet is idle
File is idle
USB is idle
Aux is idle
Trigger is idle
Queue is idle
LCD is idle
SBC is idle
Daemon is idle
Aux2 is idle
Autopause is idle
File2 is idle
Queue2 is idle
USB2 is idle
=== CAN ===
Bus 0: interface CAN0, RRF CAN-FD protocol, messages queued 1317558, received 3015152, lost 0, ignored 0, errs 0, boc 0
Longest wait 2ms for reply type 6061, peak Tx sync delay 283, free buffers 50 (min 49), ts 714498/714497/0, Tx timeouts 0,0,0,0,0,0
=== Network ===
Slowest loop: 506.78ms; fastest: 0.00ms
Responder states: MQTT(0) HTTP(0) HTTP(0) HTTP(0) HTTP(0) HTTP(0) HTTP(0) FTP(0)
HTTP sessions: 2 of 8
Uploads/Errors: 19/0
=== WiFi ===
Interface state: active
Module is connected to access point 
Failed messages: pending 0, notrdy 0, noresp 0
Bad header: 0/0
Firmware version 3.1.3 (esp32)
Module reset reason: Power up, Vcc 0.00, flash size 4194304, free heap 155268
MAC address 00:00:00:00:00:00
IP address 0.0.0.0
Signal strength -33dBm, channel 2, mode 802.11n, reconnections 0
Clock register 00002002
Socket states: 0 0 0 0 0 0 0 0`;

export const SB2040_371 = `Diagnostics for board 124:
Duet SB2040PROMAX3 (RP2040) firmware version 3.7.1 (2026-12-09 22:31:32) Clock 200.0MHz
Bootloader ID: RP2040
All averaging filters OK
Never used RAM 220776, free system stack 0 words
Tasks: ACCEL(3,nWait 6,0.0%,115) ScanSens(6,nWait 6,22.4%,42) Move(3,nWait 7,0.0%,119) TMC(2,delaying,1.9%,45) HEAT(2,nWait 6,0.1%,103) CanAsync(5,nWait 4,0.0%,48) CanRecv(3,nWait 1,0.0%,339) CanClock(5,nWait 1,0.0%,317) MAIN(1,running,74.4%,425) IDLE(0,ready,0.0%,21) USBD(2,blocked,0.0%,144) AIN(2,delaying,1.2%,245), total 100.0%
Owned mutexes:
Last reset 41:52:51 ago, cause: power up or brownout
Last software reset data not available
Moves scheduled 0, hiccups 0 (0.00/0.00ms), segs 0, step errors 0 (types 0x0), maxLate 0 maxPrep 0, ebfmin 0.00 max 0.00
Sync err accum -190, peak jitter -5/3, min/max Rx delay 246/610, resyncs 0/0, 
MCU temperature: min 13.1°C, current 35.6°C, max 37.4°C
Driver 0: pos 0, 606.6 steps/mm, standstill, SG min 0, temp 36.8°C, read errors 0, write errors 0, ifcnt 13, reads 5832, writes 0, timeouts 0, DMA errors 0
CAN messages queued 530, send timeouts 0, received 111, lost 0, ignored 0, errs 0, boc 0, free buffers 38, min 38, rx starve 0, error reg 0
dup 0, oos 0/0/0/0, rxMotionDelay 0
Connection timeout 10s, sync losses 0, timeout shutdowns 0
Accelerometer: LIS2DW, status: 00
Inductive sensor: raw value 59447598, frequency 4.43MHz, current setting 12, ok
I2C 0 bus errors 0, naks 0, contentions 0, other errors 0, bus recoveries 0`;
