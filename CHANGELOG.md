# Changelog

All notable changes to this project are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.5.0] - 2026-12-16

### Added

- A `colors` option: set to `false`, the row is black and white, with the account tag in reverse video.
- README: how to pin a release (`xKisho/usage-band#vX.Y.Z`), and what the guard and the estimates cost in tokens.

### Changed

- The tests run on Linux, macOS and Windows.

## [0.4.2] - 2026-12-14

### Changed

- `/usage-band setup` offers the cost estimates as its first answer, marked as recommended. They stay off by default, since they change how Claude works.

### Fixed

- With the estimates on, a run where nobody can answer (`claude -p`, the SDK) no longer tells Claude to ask before large work, which would end the run with the work undone: it does what fits and says what it left out.

## [0.4.1] - 2026-12-14

### Added

- Screenshots in the README: the terminal, the desktop app and VS Code (extension panel and integrated terminal).

### Changed

- The estimate's note says how long until each reset ("resets at 23:20 (in 4 h)", rounded down), since Claude knows the date but not the time, and the age of figures taken from the state file.
- Agents Claude starts together in one turn share one confirmation question instead of asking it once each. A yes holds for the rest of the turn; after a no, the next agent asks again.
- A state file older than a week no longer stands in before the first reply.
- After a reset, the row says it is waiting for new figures rather than for the first reply.
- The CI installs the Claude Code version the README names (2.1.346) instead of the latest one.

### Fixed

- A window whose reset time has passed is left out of the row, `/usage-band`, the agent confirmation and the estimate until new figures arrive, instead of showing the figures from before the reset.
- The estimate no longer counts 0 points for a request that began before any figures arrived, or whose window reset meanwhile: such a request is left out of that window's points, so the range and the average Claude gets are not pulled down.
- The estimate no longer counts the first request of a session from state file figures: those may be hours old, and the cost would take in all the use made elsewhere since.
- Reset times are compared as instants, within a minute, not as text, so the same reset written another way does not look like a new window to the guard and the estimate.
- New figures that arrive at the end of a turn are no longer overwritten with the ones before them.
- A relative `stateFile`, from `/config`, the options or `USAGE_BAND_STATE_FILE`, goes under the home folder instead of each session's working folder. In `/usage-band setup`, a typed state file is taken only as a full path (starting with `~/`, `/` or a drive letter); anything else leaves the option as it was, and setup says so.
- A `guardWarnAt` set above `guardStopAt` no longer makes the stop note speak after every reply: the warning threshold is held at the stop one.
- An age of 90 to 119 minutes reads in minutes instead of being rounded to "2 h".
- A window the band does not know is named the same way in the row and in the notes to Claude.
- The `/usage-band` example in the README shows the Guard and Estimate lines.

### Security

- Figures read from the state file are taken only with a plain window name (letters and underscores) and a finite figure, so a changed file cannot put text into the notes Claude reads.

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

[Unreleased]: https://github.com/xKisho/usage-band/compare/v0.5.0...HEAD
[0.5.0]: https://github.com/xKisho/usage-band/compare/v0.4.2...v0.5.0
[0.4.2]: https://github.com/xKisho/usage-band/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/xKisho/usage-band/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/xKisho/usage-band/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/xKisho/usage-band/releases/tag/v0.3.0
