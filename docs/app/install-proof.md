# Installer: CI build and install proof

The `Installer` workflow (`.github/workflows/installer.yml`) builds the per-user NSIS installer on a clean `windows-latest` runner with `npm run build`, and uploads it with `SHA256SUMS.txt` as the artifact `installer-<commit sha>`. It runs on every push to a `ticket/**` or `integration/**` branch and on manual dispatch; those builds sign nothing. The release workflow calls it with `sign-updater: true`, which adds the signed updater signature (`<installer>.sig`) to the artifact; see [releasing.md](../releasing.md). The installer itself is unsigned in v1 either way.

## Verify a download

1. Download the artifact in a browser and unzip it with Explorer (or, for a release, download the installer and `SHA256SUMS.txt`). Chrome blocks the unsigned installer as dangerous: open `chrome://downloads` and choose **Keep** (in some versions under the entry's menu). Downloading another way (`gh run download`, some archivers) drops the Mark-of-the-Web, and SmartScreen then shows no warning.
2. In PowerShell, in the folder that holds both files:

   ```powershell
   (Get-FileHash -Algorithm SHA256 .\VersionBar_<version>_x64-setup.exe).Hash.ToLower()
   Get-Content .\SHA256SUMS.txt
   ```

   The hash from the first command must match the one on the installer's line in the file. Do not run the installer if they differ.

## SmartScreen

Windows SmartScreen shows "Windows protected your PC" for unsigned installers, because no certificate vouches for the publisher. After verifying the checksum, choose "More info", then "Run anyway". The installer needs no administrator rights: it installs for the current user only.

## What the installer contains

`npm run build` runs `tauri build`. `bundle.targets` (`nsis`), `bundle.windows.nsis.installMode` (`currentUser`, so no administrator rights) and `bundle.resources` live in `app/src-tauri/tauri.conf.json`. The resources copy `core/pyproject.toml`, `uv.lock`, `.python-version`, `README.md` and `src/` from the same checkout into the installed `core/` folder, so the bundled core always matches the app commit. The layout and the app-data environment are described in [bundled-core.md](bundled-core.md).

## Human install proof (checklist for the maintainer)

Done by a person on a real Windows machine that has uv. CI cannot do it, and no evidence is recorded until someone has. Leave the ticket open for any failed check. Never substitute a locally built installer.

Setup: take the installer from a green `Installer` run and verify its SHA-256 as above. For the system-Python proof, note whether a system Python is on PATH.

Install and first run

1. Run the installer. Confirm the SmartScreen warning appears and "Run anyway" works, and that there is no UAC prompt. Confirm it installed under `%LOCALAPPDATA%\Programs`, not Program Files.
2. Launch the app. Confirm the tray icon appears and the popup opens from it.
3. First run: note how long the first preparation takes (uv downloads Python and packages) and what the popup shows meanwhile. Confirm it ends with a live scan of the tools.
4. Confirm `%LOCALAPPDATA%\io.github.7ahery.versionbar\core-env` was created by the app at runtime, and that nothing was written into the install folder.
5. Use Refresh and confirm a new scan appears.

uv discovery

6. Missing uv: hide uv (rename it, and remove it from PATH, `UV_INSTALL_DIR` and the default user-local bin), launch, and confirm the popup shows the uv-missing state with a copyable install command. The app must not install anything. Restore uv, use Refresh, and confirm it recovers without a restart.
7. Fallback without an interactive shell PATH: start the app from the Start menu or at login, with a PATH that lacks uv and uv only in `UV_INSTALL_DIR` or the default user-local bin (`%USERPROFILE%\.local\bin`). Confirm the scan works.

Independence

8. Confirm the installed app uses neither the checkout nor the system Python: move or rename any repo checkout and, if possible, remove the system Python from PATH; scans must still work. In Process Explorer or Task Manager, check that the running `python.exe` lives under uv's managed Python folder and `core-env`, and that the `versionbar` code is loaded from the install folder's `core`.

Uninstall and upgrade

9. Uninstall from Settings, Apps with no UAC prompt. Confirm the tray icon is gone and the install folder is removed. Record what happens to `core-env` in app data.
10. Reinstall, and also install a newer CI installer over an older one (different commits, ideally with a changed `uv.lock`). Confirm `core-env` is kept, the next scan re-syncs it to the new bundled version and dependencies, and the scan still works.

Record the date, Windows version, commit, and the result and timing of each step in [native-observations.md](native-observations.md).

## Release gate (checklist for the maintainer)

Done by a person before the first production release. No evidence is recorded until someone has. Authenticode signing is out of scope (ADR 0010).

Updater key and secrets

1. Keep the updater private key and its password outside the repository (a password manager). The public key is already in `plugins.updater.pubkey` in `app/src-tauri/tauri.conf.json`; if the key pair is ever replaced, update it there in the same change.
2. Create the environment `release` (Settings, Environments). Under Deployment branches and tags choose Selected branches and tags and add `main` only. Add the environment secrets `TAURI_SIGNING_PRIVATE_KEY` (the key file's content) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Do not also add them as repository secrets: those would be readable from any branch.
3. Before relying on the updater, confirm from a signed-out browser or `curl` without credentials that a release's assets and `https://github.com/7ahery/versionbar/releases/latest/download/latest.json` download anonymously. While the repository is private they will not, and installed apps cannot update.

Prerelease rehearsal

4. Trigger a prerelease from CI, never from a local build: land a commit on `main` whose message ends with the footer `Release-As: 0.1.0-rc.1`, for example a PR containing `git commit --allow-empty -m "chore: release 0.1.0-rc.1" -m "Release-As: 0.1.0-rc.1"`. With a squash merge, check that the footer is still in the squashed commit's description. release-please then updates the open release PR (or opens one); **before merging, check that its title says `chore(main): release 0.1.0-rc.1`**, and if it says anything else (such as 1.0.0), stop and fix the footer. Without the footer the first release PR is titled `release 0.1.0` (the config sets `initial-version`). After the rc is published, the version for the full release is not derived from the prerelease tag: land another empty commit with a `Release-As: 0.1.0` footer the same way and again check the PR title says `release 0.1.0` before merging. (Confirmed on 2026-10-29 by dry run only for the first release without a footer; the rc-to-full step relies on the footer and cannot be dry-run until an rc tag exists, so read the title.)
5. Confirm the release page shows the release as **Pre-release** and that `releases/latest` still points at the previous full release (or 404s if there is none) before going on. If it shows as a normal release, stop: installed apps would be offered it.
6. Record the published version and tag, the release's assets (installer, `.sig`, `SHA256SUMS.txt`, `latest.json`), and the installer's SHA-256 checked against `SHA256SUMS.txt` as in [Verify a download](#verify-a-download).
7. Check the prerelease's own feed, `https://github.com/7ahery/versionbar/releases/download/v0.1.0-rc.1/latest.json`, not `releases/latest` (which never serves a prerelease): it downloads anonymously, `version` matches the tag, `platforms.windows-x86_64.url` downloads that release's installer, and `signature` is the `.sig` file's content. While the repository is private, use a controlled reachable test feed instead and record which one was used.
8. Verify the signature against the public key. The `.sig` file and `plugins.updater.pubkey` are both base64-encoded minisign files: decode each to a file and run `minisign -V -p <decoded pubkey> -m <installer> -x <decoded sig>` (the Tauri CLI has no verify command). The shipped feed only serves full releases, so the in-app update is proved from an installed prerelease (for example `0.1.0-rc.1`) to the next CI-built full release on `releases/latest`, once the feed downloads anonymously (step 3; DEV-11): wait for the banner `Update to v<version> → Install & restart` (update checks on), confirm it, and after the restart record that the app and the core report the new version and the next scan succeeds ([updates.md](updates.md)).

If a release run fails after release-please has published the release, the release has no assets and `releases/latest/download/latest.json` returns 404 (for a full release) until the failed jobs are re-run with Re-run failed jobs on that workflow run (re-run first; a real defect ships in the next patch release, as below). The same 404 is normal while a full release is still building. While it lasts, installed apps' update checks fail with an error (the Tauri updater counts only 204 as "no update"); the app shows nothing for a failed check, keeps any earlier offer and tries again at its next daily check ([updates.md](updates.md#failures)).

Record the date, versions, checksums and results in [native-observations.md](native-observations.md).

## PyPI publication and retry (#33)

The release run also builds the wheel and sdist once (`build-dist`), installs those exact files into throwaway uv tool folders on Windows and Ubuntu (`verify-dist`), and only then uploads them (`publish-pypi`, PyPI Trusted Publishing: no token, environment `pypi`). The published version is the release tag as PEP 440 (`v0.1.0-rc.1` becomes `0.1.0rc1`); the run stops before building if the version files disagree with the tag.

Retrying a failed PyPI side. Use **Re-run failed jobs** on the same release-please run first; a re-run never needs a new version or tag.
- The PyPI jobs and the installer jobs are independent, so one side can fail and be re-run while the other stays green. Each failure shows in the run.
- A re-run of `publish-pypi` uploads the identical files built by the first attempt, and `skip-existing` makes it finish a partial upload instead of failing on files PyPI already has. PyPI never accepts a different file under a version number it has seen, so do not bump the version to "fix" a half-published release; fix the cause and re-run.
- If `build-dist`, `verify-dist` or `publish-pypi` failed, first use **Re-run failed jobs** on the same run. `verify-dist` resolves dependencies from PyPI on two runners, so a transient failure is likely, and nothing was published by a failed `build-dist` or `verify-dist`.
- Only if the failure is a real defect that re-running cannot fix: fix it on `main` and let the next patch release ship the app and the PyPI package together. Then add a note to the broken version's GitHub release that it has no PyPI package (`gh release edit <tag> --notes-file`, keeping the existing notes), so nobody waits for it.
- If PyPI rejected the upload with an identity error, the Trusted Publisher does not match: it must be owner `7ahery`, repository `versionbar`, workflow `release-please.yml`, environment `pypi`. Fix it on pypi.org and re-run.

One-time setup by the maintainer (before the first release)

1. Check that the name `versionbar` is free on PyPI. If someone else holds it, stop and decide the new name explicitly (names are defined in few places, see AGENTS.md).
2. On pypi.org, Your account, Publishing, add a pending publisher: project `versionbar`, owner `7ahery`, repository `versionbar`, workflow `release-please.yml`, environment `pypi`. A pending publisher does not reserve the name until the first publish.
3. Create the environment `pypi` (Settings, Environments), limited to the `main` branch. It needs no secrets.
4. After two published prereleases, record the isolated-environment proof in [pypi-evidence.md](../pypi-evidence.md). The upgrade sequence is: `uv tool install "versionbar>=<rc1>" --prerelease allow` while `<rc1>` is the newest version, `uvx --from "versionbar==<rc1>" versionbar --version`, then `uv tool upgrade versionbar --prerelease allow` once `<rc2>` is published. Do not install with `==`: uv keeps the exact pin and the upgrade does nothing. Checked with uv 0.12.23 on real PyPI prereleases (details in pypi-evidence.md).

Prerelease marking. The `mark-prerelease` job flags a `-rc` release as a GitHub prerelease before anything is built (`verify-release` needs it). If it fails, the release exists and may be shown as the latest release for a moment: use **Re-run failed jobs** on the same run, which re-runs only that job with the original outputs and then the jobs that wait for it. If re-running cannot work, mark it by hand (`gh release edit <tag> --prerelease --latest=false`) and re-run the failed jobs anyway; do not start a new release.

## v0.1.0 qualification results

Ticket #35. Agent part run on 2026-10-29 on the maintainer machine (Windows 11 Pro 10.0.26200, uv 0.12.23, node 24.21.0, rustc 1.99.1), from `main` at 3ed5d52. Ticked means run and passed in that session; unticked means not run. Nothing here is inferred from a ticket's earlier evidence.

Run by the agent

- [x] `npm run lint` (core ruff and ty, taplo, actionlint, version consistency, generated files current, UI tsc/ESLint/Prettier, rustfmt, clippy `-D warnings`, cargo-deny): exit 0.
- [x] `npm run test` (core pytest including the install smoke test, repo node tests, Vitest, `cargo test --locked`): exit 0.
- [x] Root scripts: `cli` (`npm run cli -- --version` prints 0.1.0), `doctor` (all five contributor tools pass), `gen` (checked through `lint:gen`: no stale files), `lint` and `test` ran. `dev` and `build` were not run: `dev` opens an interactive app, and a local unsigned `build` is never evidence. Their wiring was read instead: `app/package.json` maps them to `tauri dev` and `tauri build`, and `tauri.conf.json` sets the Vite commands, `frontendDist`, the `nsis` target and the updater public key; the `Installer` workflow runs `npm run build` on a clean runner.
- [x] Version consistency: `core/pyproject.toml`, `app/src-tauri/Cargo.toml` and the root `package.json` all say 0.1.0 (`lint:versions`). `.release-please-manifest.json` says 0.0.0 on purpose until the first release (README, Releases).
- [x] Capture checklist against the committed fixtures. Spec #1 lists 34 tools. The v1 catalog is 25: pnpm and yarn were dropped (DEV-6), and poetry, pyenv, scoop, bun, deno, fnm and volta are deferred to #45 (DEV-7), each for lack of real captured output. All 25 built-in tools have a fixture under `core/tests/fixtures/<tool>/`. All five providers have one: `nvm` (nvm-windows 2.0.1 and its Node), `uv` (`uv python list`), `py` (`py -0p`), `rustup` (toolchain captures) and `dotnet` (`dotnet --list-sdks`). Gap for the maintainer to accept, not to fill by hand: the shipped catalog is 25 tools, not the spec's 34. Only git has a Linux capture, so Linux behaviour of the other tools is unverified.
- [x] Scan timing, full catalog (25 tools, 13 found, 12 missing), seven runs of `versionbar list --json`: 1.09 to 1.11 s from the installed console script, 1.12 to 1.15 s through `uv run`. Interpreter and import start-up is about 0.65 s of that (`versionbar --version` alone takes 0.65 to 0.71 s); the scan is about 0.4 s. That is slightly over the roughly one-second goal, almost all of it start-up, which scan code cannot reduce. Serialization: the version commands of all tools and providers share one pool of 16 and overlap. The only sequential parts are resolving each tool's PATH hits while submitting jobs and collecting provider results in definition order, both cheap next to process start-up. No avoidable serialization worth a change was found. No CI threshold, by design.
- [x] README: Install section (uv usage, release download, checksum check, SmartScreen, signed updates versus unsigned installer) and scan timing updated.

Not yet run: human items for the maintainer

- [ ] Real Windows QA: tray placement and click-away, popup recreation, single instance, autostart, restricted PATH and uv fallback, app-data preparation, missing-uv, timeout and error recovery, instant saved startup, background, menu and popup refresh, config reload, search, details and actions, themes and Mica, changes and order, and that the last successful data survives a failure.
- [ ] The install proof above (steps 1 to 10) from a green CI installer.
- [ ] Release gate steps 1 to 8: updater key and `release` environment, prerelease rehearsal (`0.1.0-rc.1`), checksum and feed check, signature verification with minisign.
- [ ] Two published prereleases and the isolated uv install, `uvx` and upgrade evidence in [pypi-evidence.md](../pypi-evidence.md); the PyPI name check and Trusted Publisher setup.
- [ ] Confirmed signed in-app update from a CI-built prerelease to the next CI-built full release through `releases/latest` (DEV-11).
- [ ] Anonymous access to production release metadata and artifacts. The repository is private as of 2026-10-29 (`gh repo view`), so this cannot pass until it is public.
- [ ] Merge the v0.1.0 release PR once the above are recorded. **Release blocker found 2026-10-29:** the open release PR (#55) was titled `chore(main): release 1.0.0` and bumps every version file to 1.0.0, because with no earlier release tag release-please ignored the `0.0.0` manifest and used its default initial version. Fixed by `"initial-version": "0.1.0"` in `release-please-config.json` (ticket branch `ticket/31-qualification`; it takes effect once that is on `main`, when release-please rewrites the PR). Evidence: `release-please release-pr --dry-run` (17.x, read-only, against `7ahery/versionbar` main) proposed `chore(main): release 1.0.0`; computing the pull request with the new config (the library's `buildPullRequests`, which writes nothing; the CLI dry run reads the config from GitHub, so it cannot see an unmerged change) proposed `chore(main): release 0.1.0`. After the fix merges, re-check that PR #55's title says the expected version; never merge it showing 1.0.0. The PR's `CI` run shows `action_required` because it is opened with `GITHUB_TOKEN` (DEV-9); the release workflow's own version checks stand in for it.

## v0.1.1 release results

Recorded 2026-10-30. The human items above were settled on the released builds, not on an rc.

- **No rc:** v0.1.0 was released directly, without the `0.1.0-rc.1` rehearsal (DEV-12).
- **v0.1.0 defect:** the installed app failed every scan. Its bundled core lacked `core/LICENSE`, which `license-files` in `core/pyproject.toml` requires (#33). The PyPI package was not affected. The v0.1.0 release notes carry a warning. v0.1.1 bundles the file, and `scripts/bundled-core.test.mjs` now builds the core from exactly the bundled resource set in CI.
- [x] Release runs for v0.1.0 and v0.1.1 were green. Both GitHub releases carry the setup.exe, its `.sig`, `SHA256SUMS.txt` and `latest.json`, and v0.1.1 is `Latest`. PyPI lists 0.1.0 and 0.1.1, both published by Trusted Publishing.
- [x] The repository is public, so release metadata and artifacts are anonymous.
- [x] The maintainer installed v0.1.1 from the official installer over v0.1.0. It scans, and Programs and Features shows the publisher "Michael Tahery" (DEC-29).
- [x] Real Windows QA (the checklist in "v0.1.0 qualification results") passed on v0.1.1, as reported by the maintainer.
- [x] Catalog (25 tools) and scan timing (about 1.1 s) accepted by the maintainer for v0.1.0, recorded on #35.
- [ ] Confirmed in-app update: moved to #60 (0.1.1 → 0.1.2). v0.1.0 never checks for updates (DEV-12).
- [ ] PyPI isolated install, `uvx` and upgrade evidence in [pypi-evidence.md](../pypi-evidence.md): not recorded here. The upgrade check is part of #60.
