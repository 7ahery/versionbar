<h1 align="center">VersionBar</h1>

<p align="center">
  <b>See every dev tool on your machine, which version runs, and where it lives.</b>
</p>

<p align="center">
  <a href="https://github.com/7ahery/versionbar/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/7ahery/versionbar?style=flat-square&color=8b5cf6"></a>
  <a href="https://pypi.org/project/versionbar/"><img alt="PyPI" src="https://img.shields.io/pypi/v/versionbar?style=flat-square&color=22d3ee"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-4ade80?style=flat-square"></a>
</p>

<p align="center">
  <img src="docs/images/popup.png" alt="The VersionBar popup in dark and light: a searchable list of tools and versions, with Node.js opened to show its active install and a second one on PATH" width="100%">
</p>

Which `node` runs when you type `node`? What else is installed, and what changed since the last scan? VersionBar answers from the Windows system tray, or from a CLI.

- **25 tools out of the box:** Git, Node.js, Python, Rust, Go, Docker, .NET and more. [Add your own](docs/config.md) in a few lines of TOML.
- **Every install, not just the active one:** duplicates on PATH, plus versions held by nvm-windows, uv, the py launcher, rustup and dotnet.
- **Made for scripts too:** stable `--json` output, and a `check` command for version requirements.
- **Read-only and private:** it never installs or changes your tools, and has no telemetry.

## Get started

You need [uv](https://docs.astral.sh/uv/getting-started/installation/).

**Windows tray app:** download the installer from the [latest release](https://github.com/7ahery/versionbar/releases/latest) and run it.

> [!NOTE]
> The installer is not code-signed yet, so SmartScreen warns about it. [Verify the checksum](docs/install.md#windows-tray-app), then choose **More info** > **Run anyway**.

**CLI:**

```sh
uv tool install versionbar
```

## CLI

| You want to | Run |
| --- | --- |
| List every tool and its active version | `versionbar` |
| See every install of a tool | `versionbar show python node` |
| Check version requirements (exit code 0 or 1) | `versionbar check git "node@>=20"` |
| Get JSON | `versionbar list --json` |
| Find your config file | `versionbar config` |

The CLI also runs on Linux, but most tool definitions have only been verified on Windows.

## Docs

- [Install](docs/install.md), [configuration](docs/config.md) and [troubleshooting](docs/troubleshooting.md)
- [CLI reference](docs/cli.md): JSON output, requirement syntax, exit codes
- [Development](docs/development.md): setup, commands, adding tools and [providers](docs/providers.md)
- [Releases](docs/releasing.md) and [design decisions](docs/adr/)

## License

[MIT](LICENSE)
