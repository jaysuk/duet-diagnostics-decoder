# Changelog

Release notes for each version. The GitHub Release body for a version is taken from its section here.

## [1.0.0] - 2026-12-29

First release. **Diagnostics Decoder** reads `M122` from every Duet board and explains it in plain English. For DWC 3.7, standalone and SBC.

### ✨ New

- **Capture or paste:** read the mainboard and every CAN board in turn, or paste a report from any machine.
- **Findings:** what looks wrong, the line that shows it, what it means and what to try.
- **Line by line:** every line of the report explained.
- **Crash details:** decodes the saved crash record: the reason, what was running, and the code addresses a developer needs.
- **Snapshots:** save captures with notes and compare two of them.
- **Export:** Markdown for a forum post or a JSON bundle, with private details hidden by default.

Findings are a guide, not a diagnosis.
