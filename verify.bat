@echo off
setlocal

cd /d "%~dp0"
set "PORT=4173"
set "URL=http://127.0.0.1:%PORT%/"

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm was not found. Please install Node.js first.
  goto fail
)

echo [1/4] Running static validation...
call npm run build
if errorlevel 1 goto fail

echo.
echo [2/4] Running smoke test...
call npm run smoke
if errorlevel 1 goto fail

echo.
echo [3/4] Finding Python for local web server...
set "PYTHON_CMD="
where py >nul 2>nul
if not errorlevel 1 set "PYTHON_CMD=py -3"
if not defined PYTHON_CMD (
  where python >nul 2>nul
  if not errorlevel 1 set "PYTHON_CMD=python"
)
if not defined PYTHON_CMD (
  where python3 >nul 2>nul
  if not errorlevel 1 set "PYTHON_CMD=python3"
)
if not defined PYTHON_CMD (
  echo [ERROR] Python was not found. Please install Python 3 or run npm run build / npm run smoke only.
  goto fail
)

echo Using: %PYTHON_CMD%
echo.
echo [4/4] Starting Subscape at %URL%
echo A new terminal window will run the local server. Close that window to stop it.
start "Subscape local server" /D "%~dp0" cmd /k "%PYTHON_CMD% -m http.server %PORT%"

timeout /t 2 /nobreak >nul
start "" "%URL%"

echo.
echo Manual checklist:
echo  - Dashboard, service list, detail panel, and project cards are visible.
echo  - Search and status filter work.
echo  - Password toggle and login-name copy work.
echo  - Edit, create, JSON backup, and sample reset work.
echo.
echo Verification helper completed. Press any key to close this window.
pause >nul
exit /b 0

:fail
echo.
echo Verification failed. Please review the error above.
pause >nul
exit /b 1
