@echo off
setlocal
rem Runs an npm script, or the Supabase tool, with the project-local Node.js in .tools\ (no global Node install needed).
set "PROJECT_ROOT=%~dp0"
set "NODE_DIR=%PROJECT_ROOT%.tools\node-v24.20.0-win-x64"
set "DOCKER_USER_BIN=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin"
set "DOCKER_SYSTEM_BIN=%ProgramFiles%\Docker\Docker\resources\bin"

if not exist "%NODE_DIR%\node.exe" (
  echo Project-local Node.js was not found in .tools\. Install Node.js 24 and run npm scripts directly.
  exit /b 1
)
if "%~1"=="" goto usage

set "PATH=%NODE_DIR%;%PATH%"
if exist "%DOCKER_USER_BIN%\docker.exe" set "PATH=%DOCKER_USER_BIN%;%PATH%"
if exist "%DOCKER_SYSTEM_BIN%\docker.exe" set "PATH=%DOCKER_SYSTEM_BIN%;%PATH%"
cd /d "%PROJECT_ROOT%"
if /i "%~1"=="supabase" goto supabase
call "%NODE_DIR%\npm.cmd" run %*
exit /b %errorlevel%

:supabase
call "%NODE_DIR%\npx.cmd" %*
exit /b %errorlevel%

:usage
echo Usage: .\club-compass.cmd SCRIPT
echo   dev            Start the web app on http://localhost:3000
echo   check          Unit tests, typecheck, lint, secret scan
echo   verify         check + database tests + build + browser tests
echo   build          Production build
echo   db:start       Start local Supabase (Docker required)
echo   db:configure   Write .env.local from the running local Supabase
echo   db:reset       Recreate the local database from migrations + seed
echo   db:seed-users  Create local test accounts for every role
echo   db:test        Database security (RLS) tests
echo   db:types       Regenerate src/types/database.ts
echo   test:e2e       Browser tests (uses installed Microsoft Edge)
echo   supabase ...   The Supabase tool, for example: supabase migration up
exit /b 1
