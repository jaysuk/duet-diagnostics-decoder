/** REAL report from a healthy Duet 3 Mini 5+ on 3.7.1 with no CAN boards, 2026-12-29. Board ID, MAC and IP removed. */
export const MINI5PLUS_371 = `=== Diagnostics ===
RepRapFirmware for Duet 3 Mini 5+ version 3.7.1 (2026-12-07 15:17) running on Duet 3 Mini5plus WiFi 1.04 or later (standalone mode)
Board ID: REMOVED
Used output buffers: 1 of 40 (18 max)
=== RTOS ===
RAM: static 91928, dynamic 81936 (28 recycled), never used 70428, free sys stack 182
Tasks: NETWORK(1,nWait 7,14.1%,369) HEAT(3,nWait 6,0.0%,348) Move(4,nWait 6,0.0%,385) TMC(4,nWait 6,0.8%,106) CanSender(5,nWait 7,0.0%,327) CanClock(7,delay,0.0%,330) CanRcv0(6,nWait 1,0.0%,935) MAIN(1,run,83.8%,657) IDLE(0,ready,0.5%,25) USBD(3,blocked,0.0%,134) AIN(4,delay,0.8%,260), total 100.0%
Mutexes: WiFi(NETWORK)
=== Platform ===
Last reset 00:01:07 ago, cause: software
Last software reset at 2026-09-19 17:23, reason: User, Gcodes spinning, available RAM 68628, slot 1
Software reset code 0x0003 HFSR 0x00000000 CFSR 0x00000000 ICSR 0x0044f000 BFAR 0xe000ed38 SP 0x00000000 Task MAIN Freestk 0 n/a
Error status: 0x00
Aux0 errors 0,0,0
MCU temperature: min 21.7, current 23.8, max 23.8
Supply voltage: min 24.1, current 24.1, max 24.2, under voltage events: 0, over voltage events: 0, power good: yes
Heap OK, handles allocated/used 99/32, heap memory allocated/used/recyclable 2048/680/64, gc cycles 0
Events: 0 queued, 0 completed
Date/time: 2026-12-29 12:05:48
Slowest loop: 13.70ms; fastest: 0.16ms
=== Storage ===
Free file entries: 20
SD card 0 detected, requested/actual speed: 25.0/24.0MBytes/sec
SD card longest read time 1.3ms, write time 11.1ms, max retries 0, sectors read/written 15447/108
=== Move ===
Segments created 0, maxWait 0ms, bed comp in use: none, height map offset 0.000, hiccups added 0/0 (0.00/0.00ms), max steps late 0, ebfmin 0.00, ebfmax 0.00
Drive req/act/dcf:
 0: 0.00/0/0.00
 1: 0.00/0/0.00
 2: 0.00/0/0.00
11: 0.00/0/0.00
No step interrupt scheduled
Driver 0: standstill, SG min 0, r/w errs 0/1, ifcnt 22, reads/writes 3548/10, timeouts 0, DMA errs 0, CC errs 0
Driver 1: standstill, SG min 0, r/w errs 0/1, ifcnt 21, reads/writes 3548/10, timeouts 0, DMA errs 0, CC errs 0
Driver 2: standstill, SG min 0, r/w errs 0/1, ifcnt 21, reads/writes 3547/10, timeouts 0, DMA errs 0, CC errs 0
Driver 3: standstill, SG min 0, r/w errs 0/1, ifcnt 21, reads/writes 3547/10, timeouts 0, DMA errs 0, CC errs 0
Driver 4: standstill, SG min 0, r/w errs 0/1, ifcnt 21, reads/writes 3548/10, timeouts 0, DMA errs 0, CC errs 0
Driver 5: not present
Driver 6: not present
=== DDARing 0 ===
Scheduled moves 0, completed 0, LaErrors 0, Underruns [0, 0]
Segments left 0
Code queue is empty
=== Heat ===
Bed heaters 0:[0], chamber heaters, ordering errs 0
Heater 1 is on, I-accum = 0.0
=== GCodes ===
Movement locks held by null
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
USB2 is idle
=== CAN ===
Bus 0: interface CAN1, RRF CAN-FD protocol, messages queued 322, received 0, lost 0, ignored 0, errs 318147, boc 0
Longest wait 0ms for reply type 0, peak Tx sync delay 0, free buffers 26 (min 26), ts 322/0/0, Tx timeouts 0,0,321,0,0,0 last cancelled message type 30 dest 127
=== Network ===
Slowest loop: 27.10ms; fastest: 0.00ms
Responder states: MQTT(0) HTTP(0) HTTP(0) HTTP(0) HTTP(0) FTP(0) Telnet(0)
HTTP sessions: 2 of 8
=== WiFi ===
Interface state: active
Module is connected to access point 
Failed messages: pending 0, notrdy 0, noresp 0
Firmware version 2.4.3
Module reset reason: Power up, Vcc 0.00, flash size 4194304, free heap 206492
MAC address 00:00:00:00:00:00
IP address 0.0.0.0
Signal strength -57dBm, channel 2, mode 802.11n, reconnections 0
Clock register 00002002
Socket states: 0 0 0 0 0 0 0 0`;
