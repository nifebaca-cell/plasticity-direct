@echo off
setlocal
title Plasticity Direct
call "%~dp0plugins\plasticity-direct\run.cmd" start
if errorlevel 1 (
  echo Check your Plasticity version and installation path. Save and close ordinary Plasticity windows before retrying.
  pause
  exit /b 1
)
