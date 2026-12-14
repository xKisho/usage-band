# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Screenshots in the README: the terminal, the desktop app and VS Code (extension panel and integrated terminal).

### Fixed

- The estimate no longer counts 0 points for a request that began before any figures arrived, or whose window reset meanwhile: such a request is left out of that window's points, so the range and the average Claude gets are not pulled down.
- A window the band does not know is named the same way in the row and in the notes to Claude.

## [0.4.0] - 2026-12-14

### Added

- Cost estimates (`estimate`, off by default): with each request Claude gets what is left of each limit and what recent requests took in points and minutes, with updates during long work, so it can estimate larger work before starting, ask above `estimateAskAt` (20% of what is left), and keep to a budget given in words.
- A sixth `/usage-band setup` question for the estimates, and a line for them in `/usage-band`.

### Changed

- The `/usage-band setup` summary names each option and the choice in words, as the questions did, instead of the raw values.

### Fixed

- The guard's forecast no longer speaks just after a reset: it now waits for half an hour of figures and the window at 25% or more.
- `/usage-band` says "none" for a missing account tag instead of "off" ("nessuna" in Italian).

## [0.3.0] - 2026-12-14

First public release.

### Added

- A row above the prompt with the 5-hour and 7-day usage windows: ten-notch bars, the percentage used, and the 5-hour reset time in your local time. Green, then yellow from 70% and red from 85% (both configurable).
- The terminal also shows an optional account tag and the current model; the desktop app and VS Code show the limits only, since they already show the rest.
- English and Italian labels.
- An optional state file with the latest figures, for scripts and agents that check your limits before long work.
- Support for several accounts: the tag and the state file can follow the configuration folder (`label: auto`, `{account}`), or come from the `USAGE_BAND_*` environment variables.
- `/usage-band`, which shows the folder, tag, state file, latest figures and guard a session runs with.
- `/usage-band setup`, five questions that set the main options through `/config`.
- The limit guard, off by default: a toast, and optionally a note for Claude, when a window crosses 70% or 85%; a pause suggestion when the window resets within 30 minutes; a forecast when the current pace would use up the window before it resets.
- An optional confirmation before an agent starts while a window is past a threshold.
- Demo figures, to try the look without real ones.

[Unreleased]: https://github.com/xKisho/usage-band/compare/v0.4.0...HEAD
[0.4.0]: https://github.com/xKisho/usage-band/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/xKisho/usage-band/releases/tag/v0.3.0
