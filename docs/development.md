# Development

How to set up a checkout, run it and keep it healthy. The repo rules are in [AGENTS.md](../AGENTS.md), the vocabulary in [GLOSSARY.md](../GLOSSARY.md), the settled decisions in [adr/](adr/) and the release process in [releasing.md](releasing.md).

## Setup

Prerequisites: [uv](https://docs.astral.sh/uv/) and Node.js 24+ with npm 11. uv downloads the pinned Python (3.14) itself, so do not install a system Python. The tray app also needs Rust (rustup; `rust-toolchain.toml` selects the exact toolchain) and, on Windows, the MSVC Build Tools. Windows contributors: see [docs/setup/windows.md](setup/windows.md).

```sh
git clone https://github.com/7ahery/versionbar
cd versionbar
npm install                                # UI and Tauri CLI dependencies (npm workspace `app/`)
npm run cli -- --help                      # first run creates core/.venv
npm run doctor                             # confirm the toolchain meets the repo pins
cargo install cargo-deny@0.20.2 --locked   # once, for `npm run lint` (same version as CI)
```

Install the CLI from a checkout:

```sh
uv tool install ./core
versionbar --help
```

## Commands

All work goes through root npm scripts. `lint` and `test` run every part; the `:core`, `:repo`, `:gen`, `:ui` and `:rust` variants run one part each.

| Script | What it does |
| --- | --- |
| `npm run cli -- <args>` | Run the `versionbar` CLI from the checkout |
| `npm run dev` | Run the tray app with hot reload |
| `npm run build` | Local test build of the installer (releases come from CI) |
| `npm test` | `test:core`: pytest, CLI tests over the fake system plus an install smoke test (`uv build`, then `uv tool install` of the wheel and the sdist into a throwaway folder and run the installed command, including a live `list --json` that must find git, validate against the committed schema and never import Rich). `test:ui`: Vitest, the popup rendered with Tauri's IPC mock. `test:rust`: `cargo test` for the shell |
| `npm run gen` | Regenerate `schema/` (JSON Schemas and TS types) and the UI's product-name constant from their sources; see [schema/README.md](../schema/README.md) |
| `npm run doctor` | Check that node, npm, uv, rustc and cargo meet the repo pins, using `versionbar check` live on this machine with your normal VersionBar config (an invalid config file is reported as such). Failures name the tool and print the fix; exits 1 if anything is unmet. It checks only the contributor toolchain, not the tray app or installers |
| `npm run lint` | `lint:core`: ruff check and format check, ty. `lint:repo`: taplo (check and format, including the built-in tool definitions against their schema), actionlint. `lint:gen`: fails if any generated file is stale. `lint:ui`: `tsc --noEmit`, ESLint (typescript-eslint, react-hooks), Prettier. `lint:rust`: rustfmt, clippy `-D warnings`, cargo-deny |

CI runs the core, repo and UI checks on Windows and Ubuntu and the Rust checks on Windows only (the shell ships only for Windows, and building Tauri on Linux needs extra system packages). It also checks that PR titles and commit messages follow Conventional Commits.

## Commit messages

release-please picks the next version and writes the changelog from the commits on `main`, and silently skips any it cannot parse. So every commit needs the form `type: description` or `type(scope): description`, with one of the usual types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Merge commits are exempt. The rules are in `commitlint.config.mjs`.

- **Locally:** `npm install` points this repository's `core.hooksPath` at `.githooks/`, whose `commit-msg` hook rejects a bad message.
- **In CI:** the "Conventional Commit messages" job checks every commit in a pull request. On a direct push to `main` it can only report a bad message after the fact.

`git revert` and `git commit --fixup` write messages that do not qualify: reword a revert to `revert: ...`, and use `--no-verify` for a fixup you will squash before pushing.

## Tray app

`app/` holds the Windows tray app: the React/TS popup UI in `app/src/` (Vite, React 19, strict TypeScript, Tailwind, shadcn/ui, lucide icons) and the Tauri Rust shell in `app/src-tauri/`. The root `package.json` is an npm workspace whose only member is `app`, so one `npm install` at the root covers it, and the root scripts delegate to `app`'s own scripts.

`npm run dev` starts Vite with hot reload and runs the shell. The app lives in the system tray: left-click the icon to toggle the popup, or use the tray menu (Show versions, Quit). Launching it a second time shows the running instance's popup instead of adding a second icon. UI edits reload in place; Rust edits make `tauri dev` rebuild and restart the app. What has been verified on a real machine is recorded in [docs/app/native-observations.md](app/native-observations.md).

`npm run build` produces an NSIS installer under `app/src-tauri/target/release/bundle/` for local testing only. Published installers are built by CI in the release workflow (see [releasing.md](releasing.md)), never on a contributor's machine.

## Tool definitions and fixtures

Built-in tools are TOML files in `core/src/versionbar/definitions/` (keys: `id`, `name`, `os`, `binaries`, `version_args`, `version_regex` with a named `version` group, optional `[[via]]` shim rules, and optional per-OS `overrides.<os>` replacing `binaries`, `version_args`, `version_regex` or `via`). The engine has no per-tool code. See [docs/definitions.md](definitions.md) for every key, Windows wrappers and shim attribution.

Tests run the CLI over a fake system (`core/tests/fakes.py`) whose command output comes only from real captures in `core/tests/fixtures/<tool>/` (and `fixtures/<provider>/` for installs a provider found). Each capture records its provenance (OS, resolved path, exact command, date) beside the output; see [capture.md](capture.md) to record one.

## Tooling choices

Everything runs through `uv`, so one prerequisite covers Python and the non-Node linters:

- ruff and ty are dev dependencies of `core/` (`uv.lock`).
- taplo runs from PyPI (`uvx taplo==<pin>`). The npm `@taplo/cli` was rejected because under Node 24 on Windows it silently finds zero TOML files.
- actionlint runs from PyPI (`uvx --from actionlint-py==<pin> actionlint`), a third-party wrapper ([Mateusz-Grzelinski/actionlint-py](https://github.com/Mateusz-Grzelinski/actionlint-py)) that downloads the official rhysd/actionlint release binary.

## Updating pins

| Pin | Where |
| --- | --- |
| Python 3.14 | `core/.python-version` and `requires-python` in `core/pyproject.toml` |
| npm 11 / Node | `packageManager` and `engines.node` in `package.json`; Node in `.github/workflows/ci.yml` |
| Rust toolchain | `rust-toolchain.toml`: an exact stable release, so new clippy lints never break CI unannounced |
| Python dependencies | `core/pyproject.toml`, then `uv lock --project core` (commit `core/uv.lock`) |
| UI and Tauri CLI dependencies | exact versions in `app/package.json`, then `npm install` (commit `package-lock.json`) |
| Rust dependencies | `app/src-tauri/Cargo.toml`, then `cargo update` (commit `app/src-tauri/Cargo.lock`). Keep the `tauri` crate and `@tauri-apps/api`/`@tauri-apps/cli` on the same minor version |
| commitlint | exact versions in the root `package.json`, then `npm install` (commit `package-lock.json`) |
| cargo-deny | `tool:` in `.github/workflows/ci.yml`; policy in `app/src-tauri/deny.toml` |
| taplo, actionlint | the `lint:repo` script in `package.json` |
| GitHub Actions | exact tags in `.github/workflows/ci.yml` |

The product name lives in `core/pyproject.toml` (package and command name), `productName` and the popup window `title` in `app/src-tauri/tauri.conf.json`, and `PRODUCT_NAME` in `app/src/product.ts`. The app version is `version` in `app/src-tauri/Cargo.toml` (Tauri reads it from there). `app/src-tauri/tests/product_identity.rs` fails if the app version differs from the core's, or if the window title or `PRODUCT_NAME` differs from `productName`, the canonical display name.
