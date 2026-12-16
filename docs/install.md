# Installing VersionBar

VersionBar needs [uv](https://docs.astral.sh/uv/getting-started/installation/) and never installs it (or anything else) for you. If uv is missing, the app shows the install command and you run it yourself.

## Windows tray app

1. Download `VersionBar_<version>_x64-setup.exe` and `SHA256SUMS.txt` from the [latest release](https://github.com/7ahery/versionbar/releases/latest). Chrome may block the download because the installer is unsigned: open `chrome://downloads` and choose **Keep**.
2. Check the download, in PowerShell, in the folder that holds both files:

   ```powershell
   (Get-FileHash -Algorithm SHA256 .\VersionBar_<version>_x64-setup.exe).Hash.ToLower()
   Get-Content .\SHA256SUMS.txt
   ```

   The hash must match the one on the installer's line in `SHA256SUMS.txt` (the file's lines are `<hash> *<name>`). Do not run the installer if they differ.
3. Run the installer. SmartScreen shows "Windows protected your PC": choose **More info**, then **Run anyway**. It installs for the current user only, with no administrator prompt.

The first scan sets up VersionBar's own Python environment through uv, which can take a few minutes. If something goes wrong, see [troubleshooting.md](troubleshooting.md).

### Signing and updates

The installer and the Windows executables are **unsigned** in v1; code signing comes later. Updates **are** cryptographically signed with the project's updater key, and the app verifies the signature before installing one. The app installs an update only after you confirm it.

The update check is the only network access the app itself makes, and you can turn it off in the [config](config.md). uv may download Python and packages when it prepares the environment.

## CLI

uv is the only supported way to install the CLI. It also provides the Python the CLI runs on, so the Python it reports on is never the one it runs on.

```sh
uv tool install versionbar    # install the `versionbar` command
uvx versionbar list           # or run it once without installing
uv tool upgrade versionbar    # upgrade
```

### Prereleases

```sh
uv tool install "versionbar>=0.1.0rc1" --prerelease allow   # name a floor, not an exact pin
uvx --from "versionbar==0.1.0rc1" versionbar --version      # run one prerelease once
uv tool upgrade versionbar --prerelease allow               # move to the next prerelease
```

An exact pin (`uv tool install versionbar==0.1.0rc1`) cannot be upgraded: uv answers "Nothing to upgrade" and says to reinstall with `uv tool install versionbar@latest`. A floor installs the newest version at install time, so install it while the prerelease you want is the newest one.
