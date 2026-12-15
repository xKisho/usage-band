# Contributing

Thanks for taking the time. Bug reports, ideas and pull requests are all welcome.

## Before you start

For anything larger than a small fix, open an issue first, so we can agree on the approach before you spend time on it.

## Working on the mod

The mod is one hooks module, `hooks/register.tsx`, with its tests in `hooks/register.test.tsx`. From the repository folder:

```
claude plugin validate .
claude plugin test .
```

Both must pass before a commit. To try a change in a real session, start one with `claude --plugin-dir <path to this folder>`.

Every user-facing text exists in English and Italian (`TEXTS` in `register.tsx`): add both, and keep the Italian natural rather than word for word.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/):

```
<type>(<optional scope>): <summary>

<optional body: what changed and why, wrapped at 72 columns>

<optional trailers, such as Co-Authored-By>
```

- **type** is one of `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `ci`, `build`, `chore`, `style` or `revert`. Add `!` after it (`feat!:`) for a change that breaks existing setups.
- **summary** is in the imperative mood ("add", not "added"), starts with a lowercase letter, has no full stop, and keeps the whole first line within 72 characters.
- **body** says why the change was needed when the summary alone does not. Leave a blank line after the summary.

Examples:

```
feat: add a forecast to the limit guard
fix(setup): keep the current value for an unknown answer
docs: explain the state file format
```

One commit per logical change. Fold small corrections into the commit they correct before you open a pull request, rather than adding "fix typo" commits.

The repository ships a `commit-msg` hook that checks the first line. Turn it on once per clone:

```
git config core.hooksPath .githooks
```

The same check runs on every pull request.

## Releases

Each release gets an entry in [CHANGELOG.md](CHANGELOG.md), a version bump in `.claude-plugin/plugin.json`, the new tag in the README's "Pinning a version" example, and a `vX.Y.Z` tag.
