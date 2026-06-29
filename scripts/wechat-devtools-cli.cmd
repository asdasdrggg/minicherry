@echo off
setlocal enabledelayedexpansion

set "CLI="

if defined WECHAT_DEVTOOLS_REAL_CLI (
  if exist "%WECHAT_DEVTOOLS_REAL_CLI%" (
    set "CLI=%WECHAT_DEVTOOLS_REAL_CLI%"
    goto :found
  )
)

for %%B in ("%ProgramFiles(x86)%\Tencent" "%ProgramFiles%\Tencent" "%LOCALAPPDATA%\Programs") do (
  if exist "%%~B" (
    for /f "delims=" %%F in ('where /r "%%~B" cli.bat 2^>nul') do (
      set "CLI=%%F"
      goto :found
    )
  )
)

:found
if not defined CLI (
  echo Cannot find WeChat DevTools cli.bat. Set WECHAT_DEVTOOLS_CLI to the real cli.bat path. 1>&2
  exit /b 1
)

call "%CLI%" %*
