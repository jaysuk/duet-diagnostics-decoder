# Diagnostics Decoder

A Duet Web Control 3.7 plugin that turns `M122` output into plain English.

It works on standalone boards and with an SBC, because it has no SBC-side component.

## What it does
- **Capture**: sends `M122`, then `M122 B<address>` for each CAN board, one at a time, with progress and cancel.
  With another browser or app connected it waits about 9 seconds between boards, so replies do not get mixed up.
  It asks first if a job is running. A board that fails or times out does not stop the others.
- **Paste**: decodes M122 text from any machine, including several boards, without a connection.
- **Findings**: Problem, Worth checking, Normal or Info, each with the line that caused it, what it means and what to try.
- **Crash details**: decodes the saved crash record: what the reason means, what was running, and the code addresses a
  developer needs. It cannot name the function that crashed; that needs the map file of that firmware build.
- **Line by line**: every line of the report with a plain explanation, and what each number in it means.
- **Snapshots**: saves captures to `0:/sys/DiagnosticsDecoder/`, with notes, and compares two of them.
- **Export**: Markdown for a forum post or a JSON bundle, with private identifiers hidden by default and a preview.
- **Widget**: shows the finding counts of the last capture. It never sends anything.

## Install
Download the plugin ZIP from the releases page, then Settings, General, Plugins, Install plugin.

## Use
Open **Plugins, Diagnostics Decoder**. Note that reading M122 resets several counters, so those numbers mean
"since the previous M122".

## Limits
- Findings are a guide, not a diagnosis. Many numbers have no documented limit and are shown as Info.
- Heater faults are not part of M122, so they are not reported here.
- A report is judged incomplete by missing sections. A cut inside the very last line may go unnoticed.
- Redaction removes board IDs, IP and MAC addresses, network names and G-code file names. Macro names, note text and
  other free text are not removed; read the preview before sharing.
- Snapshots are stored unredacted on the machine.
- Older firmware formats are handled where known; unrecognised lines are shown as raw text.
- The test samples are real reports from two boards on RepRapFirmware 3.7.1, plus synthetic ones built from the firmware source.

## Requirements
Duet Web Control 3.7.

## Development
```
npm install
npm test
DWC_DIR=/path/to/DuetWebControl npm run typecheck
DWC_DIR=/path/to/DuetWebControl npm run verify-build
```
