# Diagnostics Decoder

DWC 3.7 plugin that captures M122 from every board, explains it, compares captures and exports a redacted report.
Frontend only: no SBC component, so it behaves the same standalone and in SBC mode.

## Layout
- `src/model/` pure logic: `clean`/`split` (paste handling), `parse` (line to facts), `findings`, `capture`,
  `snapshot`, `compare`, `redact`, `exporter`, `explain` (line-by-line view; words in `lines.*` of en.json),
  `crash` (saved crash record; words in `crash.*`).
- `src/components/` thin Vue; `src/i18n/en.json` holds every string.
- `src/__tests__/fixtures/samples.ts` synthetic M122 text built from firmware format strings.
- `src/__tests__/fixtures/kraken.ts`, `mini5plus.ts` real 3.7.1 reports (STM32 + RP2040 toolboard; Mini 5+), identifiers removed.

## Rules
- Every parser and threshold cites the firmware function that prints or defines it. Verify before adding one;
  use Info when the source gives no threshold. Exceptions, chosen from real reports: `VIN_SWING`, `RECENT_CRASH_SECONDS`.
- Parsers look for one line shape each, so unknown, missing and reordered lines are harmless. Never drop text.
- A healthy report must produce no Problem or Worth checking findings (tested).
- Codes sent to read details use `sendCode(code, false, false)` (logReply false), so DWC shows no notifications.
- RRF keeps replies until every HTTP session has read them, so with two clients a reply can hold (or be) another
  board's report. Always go through `reportOf`, and keep the wait in `captureBoards`.
- Machine requests only on a button press, one at a time. Write only under `0:/sys/DiagnosticsDecoder/`.

## Commands
`npm test`, `DWC_DIR=... npm run typecheck`, `DWC_DIR=... npm run verify-build`.
