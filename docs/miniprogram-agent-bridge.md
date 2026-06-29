# Miniprogram Agent Bridge

Source: https://github.com/Difficult-Burger/miniprogram-agent-bridge

This project keeps a local clone at:

```text
.tools/miniprogram-agent-bridge
```

The bridge is not consumed from npm in this workspace. Project scripts call the local clone through:

```text
scripts/wxmp-agent.mjs
```

The wrapper auto-discovers WeChat DevTools `cli.bat` on Windows. It then writes an ASCII-path shim to:

```text
%USERPROFILE%\.wechat-agent-bin\wechat-devtools-cli.cmd
```

This avoids Node `spawn()` failures when the real DevTools path or project path contains Chinese characters.

If discovery fails, set:

```powershell
$env:WECHAT_DEVTOOLS_CLI='C:\Program Files (x86)\Tencent\WeChat Web DevTools\cli.bat'
```

Use the real path printed by your WeChat DevTools installation. Chinese installation folder names are supported by discovery and do not need to be hardcoded.

## Commands

```bash
npm run wxmp:devtools:doctor
npm run wxmp:runner:doctor
npm run wxmp:open
npm run wxmp:dev
npm run wxmp:status
npm run wxmp:home-smoke
```

`wxmp:devtools:doctor` checks the DevTools CLI, project path, bridge collector, watcher, and output directory.

`wxmp:runner:doctor` checks the runner adapter, `miniprogram-automator`, and the effective DevTools CLI path.

`wxmp:open` opens this miniprogram project in WeChat DevTools.

`wxmp:dev` opens WeChat DevTools and starts the bridge log collector/watcher.

`wxmp:status` shows bridge process status.

`wxmp:home-smoke` runs a simulator flow with the local adapter and flow files.

## Local Files

```text
tests/miniprogram-agent/cherry.adapter.cjs
tests/miniprogram-agent/home-smoke.flow.cjs
```

The adapter maps page routes and selectors for this cherry shop mini program. The smoke flow currently checks:

- home page launch
- first product card tap
- product detail page observation
- orders tab relaunch
- user tab relaunch

Reports and screenshots are written under:

```text
%USERPROFILE%\.wechat-agent-runs
```

Bridge logs are written under:

```text
.wechat-agent/bridge
```

Both directories are local runtime output and are ignored by git.

## WeChat DevTools Notes

Before running real flows, open WeChat DevTools once and make sure the project can compile manually.

If automation cannot connect, enable the DevTools service port in:

```text
Settings -> Security -> Service Port
```

The first automated launch may require confirming project trust or logging into WeChat DevTools.

## Local Patch

The upstream runner defaulted to the macOS CLI path. The local clone is patched so `wxmp-runner` also honors `WECHAT_DEVTOOLS_CLI`, matching `wxmp-devtools` behavior on Windows.

`miniprogram-automator@0.12.1` also needed a local Windows patch so `.bat/.cmd` CLI paths are spawned with `shell: true`. Node prints a `DEP0190` warning for that compatibility path; this is expected for local testing.
