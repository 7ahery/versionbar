# The `versionbar` CLI

```sh
versionbar               # same as `versionbar list`
versionbar list          # table: each tool's active version, path and count of other installs
versionbar show python node  # every install of the given tools, the active one first (also: `--json`)
versionbar list --json   # machine-readable ScanResult (also: `versionbar --json`)
versionbar check git 'node@>=20' 'python@>=3.12,<4'  # exit 0 only if every requirement holds
versionbar config        # where the config file is and what it sets (also: `--json`)
versionbar tools         # every tool and provider VersionBar can detect, on every OS (also: `--json`)
versionbar schema        # JSON Schema of every --json output
versionbar --help        # every command has --help
```

Every run scans the machine live; nothing is cached. Human output uses colour only on a terminal (or when `FORCE_COLOR` is set); it is plain when piped or when `NO_COLOR` is set, and piped tables never wrap, so each tool stays on one line. `--json` output never contains colour or decoration. All output is UTF-8.

## JSON output

```json
{
  "schema_version": 1,
  "scanned_at": "2026-10-23T21:09:34.002752Z",
  "platform": "windows",
  "tools": [
    {
      "id": "git",
      "name": "Git",
      "status": "found",
      "active": { "version": "2.55.0.windows.2", "path": "C:\\Program Files\\Git\\cmd\\git.exe", "source": "path", "via": null, "raw": "git version 2.55.0.windows.2" },
      "installs": [ "...the same install..." ],
      "notes": []
    }
  ]
}
```

- `schema_version` is an integer bumped only on breaking changes. `scanned_at` is an RFC 3339 UTC timestamp. `platform` is the OS id (`windows`, `linux`).
- `status` is one of `found`, `missing`, `error`, `timeout`. A missing tool is still listed, with `active: null`; its `installs` are empty unless a provider found some off PATH (see below).
- `active` is the install that runs when you type the command: the first PATH hit, following PATHEXT on Windows (PATH order first, then PATHEXT order; extensionless files are never run). `installs` lists every install found, the active one included.
- Active versus other installs: the active install is the first hit, and it is also `installs[0]`. Every other entry in `installs` is an *other install*: a different file on PATH that the active one shadows, or an install a version manager holds (see Providers below). `list` shows how many (`len(installs) - 1`, or all of them when nothing is active). A binary reached through several PATH entries (different case on Windows, trailing separators, `.`/`..`, quotes) counts once; genuinely different files, such as `git.exe` and `git.cmd` in one folder or two folders, stay separate. Symlinks are not resolved.
- An other install whose version command fails is left out of `installs` and explained in `notes`; if the active install fails, the tool's `status` is `error` or `timeout`.
- `versionbar show <tool>...` prints the same `ScanResult`, limited to the requested tools (in the order given, repeats dropped). An unknown id exits with code 2 and lists the known ids on stderr; nothing is written to stdout.
- `source` is `path` for installs found on PATH, or the id of the provider that found it (`nvm`). `via` and `raw` are optional (`null` when absent); `raw` is the version output the version was read from.
- `notes` are human-readable diagnostics explaining a status (for example why a tool is missing, or the captured message of a failed version command). They are for people and logs, not for parsing. They are the only diagnostic field; see below for what each status puts there.

`versionbar schema` prints the JSON Schema (draft 2020-12) of every `--json` output, generated from the core's Pydantic models. The same schema and the UI's TS types are committed under [`schema/`](../schema/README.md), which also describes the compatibility rules.

## Requirement checks

`versionbar check <tool>[@<spec>]...` scans live (only the tools named) and tests each requirement against the tool's **active install**; an inactive install, such as another version a manager holds, never satisfies a requirement on its active one's behalf.

- `git` means "must be installed". `git@>=2.40` also needs a version. A spec is one or more clauses joined by commas, all of which must hold: `>=`, `>`, `<=`, `<` or `==` followed by a dotted number, e.g. `>=3.12,<4`. Spaces around clauses are ignored. Quote requirements in the shell, because `>` and `<` are redirections: `versionbar check 'node@>=20' 'python@>=3.12'`.
- Versions are compared by their leading dot-separated numbers, numerically, with missing trailing parts counted as 0. Anything after them is ignored: git's `2.55.0.windows.2` is 2.55.0, OpenSSH's `9.5p2` is 9.5. A pre-release marker straight after the numbers (`a`, `alpha`, `b`, `beta`, `c`, `rc`, `pre`, `preview`, `dev`, any case, optionally after `-` or `.` and followed by digits) ranks just below that release: `3.14.0rc1` fails `>=3.14` but passes `>=3.13` and `<3.14`; two pre-releases of the same numbers compare equal. `==2.55` therefore matches `2.55.0` but not `2.55.1`; write `>=2.55,<2.56` for "any 2.55.x". A version with no leading number can still satisfy a presence-only requirement, but fails any spec with outcome `not-comparable`. There is no `!=`, `~=` or bare-version form (`node@20` is a usage error, not a guess).
- Exit codes: `0` every requirement passed; `1` at least one failed, including a missing, erroring or timed-out tool; `2` the request is malformed (no requirements, bad syntax, unknown tool, a tool that does not exist on this OS). Usage errors are plain text on stderr even with `--json`, list every problem found, and run no scan.
- Human output has one line per requirement (`pass` or `FAIL`, the requirement as written, and the reason). `--json` prints a `CheckResult`:

```json
{
  "schema_version": 1,
  "scanned_at": "2026-10-23T21:04:52Z",
  "platform": "windows",
  "passed": false,
  "requirements": [
    {
      "requirement": "git@>=3", "tool": "git", "spec": ">=3", "passed": false,
      "outcome": "unmet", "version": "2.55.0.windows.2",
      "path": "C:\\Program Files\\Git\\cmd\\git.exe",
      "message": "git 2.55.0.windows.2 does not satisfy >=3"
    }
  ]
}
```

`outcome` is `passed`, `unmet`, `not-comparable`, `missing`, `error` or `timeout`; `version` and `path` are `null` when the tool has no active install; `message` is for people. The same requirement may appear several times (each is reported, the tool is scanned once). `schema_version` is the same counter as in a scan result; new fields or outcomes are non-breaking under the [compatibility rules](../schema/README.md).

## Providers: installs a version manager holds

Providers find the installs a version manager keeps, including ones not on PATH, and add them to `installs` after the PATH ones with the provider's id as `source`. They never change which install is active: that is always the first PATH hit, whatever the manager has selected. `check` therefore never counts them. The built-in providers, all Windows only:

| Provider | Finds |
| --- | --- |
| `nvm` (nvm-windows) | Node.js versions |
| `uv` | uv-managed Pythons |
| `py` (py launcher) | Pythons registered with the launcher |
| `rustup` | rustc and cargo in each toolchain |
| `dotnet` | .NET SDKs |

What each one reads, and how, is in [providers.md](providers.md).

One install is reported once. A file a provider names that is also a PATH hit stays the PATH install (`source: path`). nvm's shim folder (`%NVM_HOME%\.nodejs`) or `NVM_SYMLINK` on PATH serves one of nvm's versions: that PATH install gets `via: nvm`, and nvm's copy of the same version is not listed again. Each held install is run with its tool's own version command, so the version reported is what it prints, not its folder name. A provider that cannot read its manager's folders, a version folder without its executable, and a held install that fails, hangs or prints no version each add a note (prefixed with the provider's name) and lose nothing else. `versionbar tools` lists every provider with the tools and OSes it covers; [docs/providers.md](providers.md) explains how to write one.

## Failures and partial results

A scan always completes and always lists every tool (except those the config hides); one broken or slow tool never stops the others from being reported. The exit code of `list` and `show` does not depend on tool statuses. An invalid config file stops every scanning command with exit code 3 before anything runs (see [docs/config.md](config.md)).

| What happened | `status` | `active`, `installs` | `notes` |
| --- | --- | --- | --- |
| No binary on PATH | `missing` | `null`, `[]` (or the installs providers found) | `not found on PATH (looked for: …)` |
| Active install did not answer within 5 s (or the configured timeout) | `timeout` | `null`, `[]` (or the installs providers found) | `<path> did not answer within <n> s`, plus `: <its output>` if it printed anything before it was killed |
| Active install could not be started | `error` | `null`, `[]` (or the installs providers found) | `could not run <path>: <OS error>` |
| Active install exited non-zero | `error` | `null`, `[]` (or the installs providers found) | `<path> exited with code <n>: <its output>` |
| Active install printed no recognisable version | `error` | `null`, `[]` (or the installs providers found) | `<path> printed no version: <its output>` |
| An other install failed in any of these ways | `found` | that install left out | one note per failed install, same wording |
| Only Microsoft Store placeholders on PATH | `missing` | `null`, `[]` | `only Microsoft Store placeholders found on PATH (looked for: …)`, then one note per placeholder |
| A provider failed, or one of its installs did | unchanged | that install left out | `<provider name>: …`, after the PATH notes; installs from PATH and other providers stay |

## Microsoft Store placeholders and VersionBar's own Python

Windows puts `python.exe` and `python3.exe` App Execution Aliases in `%LOCALAPPDATA%\Microsoft\WindowsApps` that do not run Python: they belong to App Installer and offer to install Python from the Store (run from a terminal, they exit with code 9009). VersionBar recognises them from the alias data stored in the file itself (the App Installer's `PythonRedirector` app), without running them, and never reports them as installs. Each placeholder found gets a note, also when a real Python is found beside it; if a placeholder comes before the active install on PATH, its note says that typing the command runs the placeholder instead. Other aliases in that folder, including real tools from the same package such as `winget`, are run normally.

The core itself runs on a uv-managed Python, and `uv run`/`uvx` put that environment's scripts folder first on PATH. That folder is left out of resolution, so the Python running VersionBar is never reported as your active Python; only the PATH you have is inspected. The rule is about the virtual environment VersionBar runs in, whoever created it: if you install `versionbar` into a project venv of your own and run it with that venv activated, that venv's `Scripts` (or `bin`) folder is hidden too, and its Python is not reported. Install it with `uv tool install` or run it with `uvx` to see the venv's Python.

If the data of a `python.exe` or `python3.exe` alias cannot be read, VersionBar assumes it is a placeholder, does not run it, and says so in a note: skipping a real Python costs a note, running a placeholder could open the Store.

"Its output" is everything the command printed, stdout then stderr, decoded. Version commands run in parallel (up to 16 at once), each with a 5-second timeout (configurable); when one times out, its whole process tree is killed (so a hung program started by a `.cmd` shim cannot stall the scan). Output is decoded per stream: UTF-16 (with a BOM, or detected by its NUL bytes, as `wsl --version` prints it) or UTF-8, with Windows line endings normalised to `\n`; a version printed only on stderr (as `ssh -V` does) is found too. Captures keep the raw bytes, so every decoding case replays exactly in tests.

## Scan timing

The target is a full scan in about a second. Typical timing for the full catalog (25 tools, 13 found) on the development machine (Windows 11, 2026-10-29), seven runs of a whole `versionbar list --json` invocation: **1.09 to 1.11 s** from the installed console script (`uv run` adds about 0.03 s). About 0.65 s of that is interpreter and import start-up (`versionbar --version` alone takes as long); the scan, with its version commands overlapped, is the remaining 0.4 s or so. Earlier in-process figure for 15 tools (2026-10-24): 0.35 s in parallel versus 0.90 s one at a time.

The first full scan of the built-in core four (git, node, python and uv; four version commands, two git installs among them; the two Store placeholders are not run), same machine, 2026-10-24, median of five runs: **0.07 s** in-process and **0.65 s** for a whole `versionbar list --json` invocation, which is mostly interpreter start-up. This is a measurement, not a test: the suite proves parallelism with synchronisation in the fake system rather than with wall-clock thresholds.
