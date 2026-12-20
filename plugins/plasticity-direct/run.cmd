@echo off
setlocal EnableExtensions DisableDelayedExpansion
set "MODE=mcp"
if /I "%~1"=="start" set "MODE=start"
if /I "%~1"=="status" set "MODE=status"
if /I "%~1"=="disconnect" set "MODE=disconnect"
set "RUNTIME="
if defined CODEX_MCP_NODE_PATH if exist "%CODEX_MCP_NODE_PATH%" set "RUNTIME=%CODEX_MCP_NODE_PATH%"
if not defined RUNTIME for /f "usebackq delims=" %%N in (`%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoProfile -NonInteractive -Command "Get-AppxPackage -Name 'OpenAI.CodexPrimaryRuntime*' | Sort-Object -Property Version -Descending | ForEach-Object {Join-Path $_.InstallLocation 'dependencies\node\bin\node.exe'} | Where-Object {Test-Path -LiteralPath $_} | Select-Object -First 1"`) do set "RUNTIME=%%N"
if not defined RUNTIME if exist "%ProgramFiles%\nodejs\node.exe" set "RUNTIME=%ProgramFiles%\nodejs\node.exe"
if not defined RUNTIME (
  echo Plasticity Direct requires the Codex desktop runtime or Node.js 22.14 or newer. 1>&2
  exit /b 2
)
"%RUNTIME%" "%~dp0plasticity.cjs" %MODE%
exit /b %errorlevel%

