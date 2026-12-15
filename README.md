# usage-band

[![Tests](https://github.com/xKisho/usage-band/actions/workflows/test.yml/badge.svg)](https://github.com/xKisho/usage-band/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Your Claude Code usage limits in a row above the prompt, always in sight, and an optional guard that tells Claude to slow down before you run out.

![The usage-band row above the prompt in the terminal: a WORK label, the model, the 5-hour window at 74% in yellow with its reset time, the 7-day window at 41% in green](docs/terminal.png)

- **See the 5-hour and 7-day windows at a glance**, with the reset time, in the terminal, the desktop app's Code tab and VS Code. No need to open `/usage`.
- **Let Claude know too.** From 70% the guard asks Claude for shorter plans, from 85% to wrap up, and it can ask you before an agent starts.
- **Size the work before it starts.** Ask for tasks A to C and Claude estimates the points and the time, and suggests what fits; give it a budget such as "stay under 30% of the weekly limit" and it plans within it.
- **Nothing leaves your machine.** The figures are the ones Claude Code already receives with each reply; the mod makes no network calls and never reads your credentials.

## Quick start

```
claude plugin install usage-band --marketplace xKisho/usage-band
```

Then type `/usage-band setup` in a session and answer six questions. That is all; the rest of this page is for when you want more.

## What it shows

In the terminal:

```
[WORK] Opus 5.5  5h ▰▰▰▰▰▰▰▱▱▱  74% ↻ 18:00  7d ▰▰▰▰▱▱▱▱▱▱  41%
```

In the desktop app and VS Code, which already show the model and the account:

```
5h ▰▰▰▰▰▰▰▱▱▱  74% ↻ 18:00  7d ▰▰▰▰▱▱▱▱▱▱  41%
```

The desktop app's Code tab:

![The row above the message box in the desktop app, with the 5-hour and 7-day windows](docs/desktop.png)

The VS Code extension panel:

![The row above the message box in the VS Code extension panel](docs/vscode.png)

If the extension runs Claude Code in VS Code's terminal (`claudeCode.useTerminal`), you get the full terminal row, here with a different label:

![The full row with a PERSONAL label in VS Code's integrated terminal](docs/vscode-terminal.png)

The screenshots use the `demo` option, which shows sample figures and marks the row "(demo)".

Each bar has ten notches, one for every full 10% of the window. A bar is green, and by default turns yellow at 70% and red at 85% (with `colors` on). The time after the 5-hour bar is when that window resets, in your local time.

The figures are the ones Claude Code already receives with each reply, the same ones a custom status line gets. Since they arrive with replies, the row says it is waiting until the first one, unless a state file another session of the same account wrote in the last week can stand in: then it shows those figures with their age. A window whose reset time has passed drops out of the row until new figures arrive.

An optional guard (see "The limit guard") tells you, and Claude if you want, when a window crosses a threshold.

## Requirements

- A Claude Code version that runs mods (hooks modules). Tested with 2.1.346.
- A Pro or Max subscription. With an API key there are no plan limits to show, and the row hides after the first reply.
- Tried by hand on Windows 11. The automated tests run on Linux, macOS and Windows with each change; if you use it on macOS or Linux, an issue saying how it went is welcome.

## Install

At the prompt of a terminal session:

```
/plugin install usage-band --marketplace xKisho/usage-band
```

Answer `y` to add the marketplace, then pick a scope (the user scope loads it in every session). From a shell:

```
claude plugin install usage-band --marketplace xKisho/usage-band
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `xKisho/usage-band`, then Add plugin. A mod installed from a terminal at the user scope also loads in the desktop app's sessions.

### Pinning a version

The commands above follow the `main` branch: each `claude plugin update` brings the latest release. To stay on a release you have read, add the marketplace at its tag before installing:

```
claude plugin marketplace add xKisho/usage-band#v0.4.2
claude plugin install usage-band@xkisho
```

Every release has a tag (`vX.Y.Z`), listed on the [releases page](https://github.com/xKisho/usage-band/releases) with its changes. To move to another release, remove the marketplace with `claude plugin marketplace remove xkisho` and add it again at the new tag.

### First setup

Then, in a session, type:

```
/usage-band setup
```

It asks six questions (language, the account tag, the state file, the guard, the confirmation before agents, and cost estimates) and writes your answers as `/config` would, all at once at the end: closing a question halfway changes nothing. It needs an interactive session. Colors, thresholds and the guard's texts stay in `/config`. With accounts that share one `settings.json`, the answers apply to all of them (see "More than one account").

## Installing with Claude

You can also ask Claude Code to do it, for example:

> Install the usage-band mod from https://github.com/xKisho/usage-band and set it up for my accounts.

If you are Claude, or another agent, installing this mod for someone:

1. Ask before installing: a mod is code that runs in each of their sessions.
2. Ask how they keep their accounts apart, using the cases under "More than one account": a single account, one configuration folder per account (and which folders), accounts that share one `settings.json`, or switching with `/login`. Ask too which language they want (`en` or `it`), whether they want a state file, whether they want the guard (`notify` or `instruct`) and the confirmation before agents, and whether Claude should estimate larger work (`estimate`).
3. Install it from each account that should show the band, with `CLAUDE_CONFIG_DIR` set as they set it to start that account, and pass their choices with `--config`. For example:

   ```
   claude plugin install usage-band --marketplace xKisho/usage-band --config label=auto --config "stateFile=~/.claude-usage/{account}.json"
   ```

   Options left out keep their defaults.
4. If the accounts share one `settings.json`, they share the options too: use `label=auto`, or the environment variables under "More than one account". Show the user the lines before you change a shell profile or launcher, and change it only with their yes.
5. The session that ran the install may not draw the band until the user runs `/reload-plugins` or starts a new session. Then ask them to type `/usage-band` in each account: it shows the folder, the label and the state file that account uses. If they would rather answer the questions themselves, they can type `/usage-band setup` instead of step 3's `--config` values.

## Options

Every option has a default, so the mod works with no setup. After an install Claude Code may list the options you did not pass as "not yet set": they take their defaults, and nothing more is needed. You can change them in `/config`, or from a shell, with the plugin's full id:

```
claude plugin configure usage-band@xkisho
```

| Option | Default | What it does |
|---|---|---|
| `language` | `en` | Labels in English (`5h`, `7d`) or Italian (`it`: `5h`, `7g`). |
| `label` | empty | A tag shown first in the terminal, such as `WORK`. `auto` names it after the configuration folder (see below). Empty shows no tag. |
| `labelColor` | `cyan` | Background of the tag: cyan, blue, green, magenta, yellow, red or gray. Ignored with `colors` off. |
| `colors` | `true` | Colors the bars and the tag. `false` draws the row in black and white, with the tag in reverse video. |
| `showModel` | `true` | Shows the model's name in the terminal. |
| `warnAt` | `70` | Percentage at which a bar turns yellow (with `colors` on). |
| `alertAt` | `85` | Percentage at which a bar turns red (with `colors` on). |
| `stateFile` | empty | Path of a JSON file to keep up to date with the latest figures. `~` is your home folder and `{account}` the account's name (see below); a relative path goes under the home folder. Empty writes nothing. |
| `guard` | `off` | The limit guard: `off`, `notify` (a toast for you) or `instruct` (the toast and a note for Claude). See below. |
| `guardWarnAt` | `70` | Percentage at which the guard asks for shorter plans. |
| `guardStopAt` | `85` | Percentage at which the guard asks to wrap up. |
| `guardWarnText` | empty | Your own text for the warning note; `{window}`, `{percent}` and `{reset}` are filled in. Empty uses the built-in one. |
| `guardStopText` | empty | Your own text for the stop note, with the same placeholders. |
| `guardAgents` | `off` | Asks you before an agent starts while a window is past a threshold: `warn`, `stop`, or `off`. |
| `estimate` | `false` | Cost estimates before large work: Claude gets what is left of each limit and what recent requests took, and estimates before it starts. See below. |
| `estimateAskAt` | `20` | Claude asks before starting work it estimates above this share of what is left of a limit. |
| `demo` | `false` | Shows made-up figures (74% and 41%) so you can try the look. It writes no state file. |

## More than one account

Claude Code does not tell a mod which account is signed in, so the band tells accounts apart by their configuration folder, the one `CLAUDE_CONFIG_DIR` points to, and by three environment variables. To see what a session uses, type `/usage-band`:

```
usage-band
Configuration folder: /home/you/.claude-work (account: work)
Label: WORK, blue (from the environment)
State file: /home/you/.claude-usage/work.json (from the options), written by this session at 18:02
Latest figures: 5h 74% · 7d 41%
Guard: instruct, 70% / 85%, agents 85%
Estimate: on, threshold 20% of what is left
```

The account's name comes from the folder: `.claude-work` is `work`, `.claude-studio` is `studio`, and the default `.claude` has none. Two option values use it. With `label` set to `auto`, the tag is that name in capitals (`WORK`), and the default folder shows no tag. In `stateFile`, `{account}` becomes that name, or `default` for the default folder.

How you set things up depends on how your accounts are kept apart.

### Each account has its own configuration folder

This is the usual setup, and each folder keeps its own plugins and settings. Install the mod in each account, with `CLAUDE_CONFIG_DIR` set as you set it to start that account:

```
CLAUDE_CONFIG_DIR=~/.claude-work claude plugin install usage-band --marketplace xKisho/usage-band
```

Then set the options in each account, from `/config` in one of its sessions. If your folders follow the `.claude-<name>` pattern, `label: auto` and a `stateFile` such as `~/.claude-usage/{account}.json` give the same result with the same values everywhere.

### The accounts share one settings.json

Some setups link the second folder's `settings.json` to the first one's, so both accounts share their settings, and the band's options with them. You have two ways to tell the accounts apart.

The first works when the second folder follows the `.claude-<name>` pattern: set `label` to `auto` and put `{account}` in `stateFile`. The second account then shows its name, and the default one shows no tag.

The second way gives you full control: set environment variables where you start the second account, and they win over the options.

| Variable | Overrides |
|---|---|
| `USAGE_BAND_LABEL` | `label` (`auto` works here too) |
| `USAGE_BAND_LABEL_COLOR` | `labelColor` (one of the listed colors) |
| `USAGE_BAND_STATE_FILE` | `stateFile` |

In PowerShell, for example in your profile:

```powershell
function claude-work {
    $env:CLAUDE_CONFIG_DIR = "$HOME\.claude-work"
    $env:USAGE_BAND_LABEL = "WORK"
    $env:USAGE_BAND_LABEL_COLOR = "blue"
    $env:USAGE_BAND_STATE_FILE = "~/.claude-usage/work.json"
    claude @args
}
```

PowerShell keeps these variables in the window after the function returns. If you start the other account from the same window, clear them first with `Remove-Item Env:USAGE_BAND_*`.

In bash or zsh, in `~/.bashrc` or `~/.zshrc`:

```sh
claude-work() {
  CLAUDE_CONFIG_DIR="$HOME/.claude-work" \
  USAGE_BAND_LABEL=WORK \
  USAGE_BAND_LABEL_COLOR=blue \
  USAGE_BAND_STATE_FILE="~/.claude-usage/work.json" \
  claude "$@"
}
```

In cmd, as a `claude-work.cmd` file somewhere on your `PATH`:

```bat
@echo off
setlocal
set CLAUDE_CONFIG_DIR=%USERPROFILE%\.claude-work
set USAGE_BAND_LABEL=WORK
set USAGE_BAND_LABEL_COLOR=blue
set USAGE_BAND_STATE_FILE=~/.claude-usage/work.json
claude %*
```

The band reads the variables when the session starts.

### Switching accounts with /login in one folder

The band cannot tell these accounts apart: they share the folder, the options and the state file, so the file holds the figures of whichever account replied last. Give each account its own configuration folder if you need them separate.

### The desktop app and VS Code

Neither shows the tag. The band there shows the limits of the account the session runs on, and writes the state file of the folder it runs on, which `/usage-band` tells you.

## The limit guard

Off by default. With `guard` set, the band speaks once each time a window crosses a threshold, and again only after that window resets or drops back under:

- from `guardWarnAt` (70%): keep plans short, and ask before long work or before starting agents;
- from `guardStopAt` (85%): finish the step in progress and leave notes to pick it up again. If the window resets within 30 minutes, it suggests a pause until then instead;
- the forecast: when the pace since the window's first reading would reach 100% before a reset that is less than five hours away, it suggests a shorter plan. It needs half an hour of figures, a rise of three points and the window at 25% or more, so a few busy minutes right after a reset do not set it off, and a 7-day window speaks only in its last hours.

With `notify` you get a toast. With `instruct` you get the toast, and Claude gets the same text as a short note with its next request, plus one fixed line in its system prompt that says what the notes mean. The line is the same every turn, so it does not break the prompt cache. It is an instruction, not a block: Claude can still be asked to go on.

Before the first reply the engine has no figures. If `stateFile` is set and the file was written by another session of the same configuration folder, the band and the guard use it, and the note says how old the figures are.

`guardAgents` is the one hard stop, and it works with the guard off too: past its threshold, starting an agent opens a question, and the agent starts only if you say so. Agents Claude starts together in one turn share the question; a yes holds for the rest of that turn, while after a no the next agent asks again. In a non-interactive run (`claude -p`, the SDK) nobody can answer, so it never asks there. If the mod itself fails, the agent starts.

## Cost estimates

Off by default, since it changes how Claude works, but recommended: `/usage-band setup` offers it as the first answer. With `estimate` on, you can ask for a batch of work and let Claude size it first:

> Do tasks A to C on your own, without stopping.

> I estimate about 10 points of the 5-hour limit and 3 hours for all three. You have 25 points left before the 17:10 reset, so A and B fit and C would be close. Start with A and B?

Or give it a budget and let it plan:

> Do as many of the open tasks as you can, but stay under 30% of the weekly limit.

To make that possible, the band gives Claude three things:

- with each request, a short note: how much of each limit is left, when it resets and how long until then, and what the last requests of the session took in points and minutes;
- during long work, an update each time a limit rises two points, so it can keep to a budget;
- one fixed line in its system prompt that says what to do with them: before work with several steps or done on its own, estimate its cost and duration and say it in one line; ask before starting when the estimate is above `estimateAskAt` (20%) of what is left, or would not fit before the reset (in a run where nobody can answer, such as `claude -p` or the SDK, it does what fits and says what it left out); keep to a budget given in words.

The estimate is Claude's judgment of how big the work is, measured against real figures. The limits move in whole points, so small requests show as +0, and the history needs a few requests before it says much. The figures are the account's, so work in another session of the same account counts too. The notes are a few dozen tokens each and do not break the prompt cache.

## What it costs in tokens

The row itself sends nothing to Claude. Three options add text to what Claude reads, all off by default:

- `guard: instruct`: one fixed line in the system prompt, about 80 tokens, the same every turn so it stays in the prompt cache; then a note of about 30 tokens once per threshold and window, and one for the forecast.
- `estimate: true`: one fixed line in the system prompt, about 190 tokens, cached the same way; then a note of about 60 tokens with each request you type, and one of about 30 tokens every two points during long work.
- `guardAgents`: when you answer no before an agent starts, Claude gets one line of about 25 tokens saying why.

These are estimates from the length of the English texts (about four characters a token). A Claude Code request usually carries tens of thousands of tokens of context, so the notes add well under 1% to it.

## The state file

With `stateFile` set, the mod rewrites that file whenever new figures arrive, so a script or an agent can check your limits before starting long work:

```json
{
  "updatedAt": "2026-12-13T16:05:12.000Z",
  "label": "WORK",
  "configDir": "/home/you/.claude-work",
  "sessionId": "…",
  "model": "Opus 5.5",
  "fiveHour": { "usedPercent": 74, "resetsAt": "2026-12-13T17:00:00Z" },
  "sevenDay": { "usedPercent": 41, "resetsAt": "2026-12-18T09:00:00Z" },
  "windows": [
    { "kind": "five_hour", "usedPercent": 74, "resetsAt": "2026-12-13T17:00:00Z" },
    { "kind": "seven_day", "usedPercent": 41, "resetsAt": "2026-12-18T09:00:00Z" }
  ]
}
```

The file changes only while a session of that account is open, so check `updatedAt` before trusting it, and a window whose `resetsAt` has passed has started again. A window Claude Code does not report is `null`.

## Uninstall

```
claude plugin uninstall usage-band
```

## Development

The mod is one hooks module, `hooks/register.tsx`, with its tests beside it. From the repository folder:

```
claude plugin validate .
claude plugin test .
```

To try a change without installing it, start a session with `claude --plugin-dir <path to this folder>`. Claude Code writes the editor types into `.claude-plugin/types/` the first time it loads the mod; that folder is not in the repository.

See [CONTRIBUTING.md](CONTRIBUTING.md) for how commits are written, and [CHANGELOG.md](CHANGELOG.md) for what changed in each version.

## License

MIT, see [LICENSE](LICENSE).
