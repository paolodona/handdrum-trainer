# 1Password authentication helper for the deploy scripts (same as the other apps on the VPS).
# Dot-source this file: . "$PSScriptRoot/op-auth.ps1"
#
# Sets $host_ and $user. Handpan runs on the same VPS as whatevernote, as the same user, so it
# reads the same 1Password item; set $env:HANDPAN_OP_ITEM to use another one.
# Throws if authentication fails (a plain `exit` in a dot-sourced file does not stop the caller).
#
# If scripts/deploy.local (git-ignored, lines `host=...` and `user=...`) exists, host and user
# come from there and 1Password is not asked at all.

$localFile = Join-Path $PSScriptRoot "deploy.local"
if (Test-Path $localFile) {
    $values = @{}
    foreach ($line in Get-Content $localFile) {
        if ($line -match '^\s*(host|user)\s*=\s*(\S+)\s*$') { $values[$Matches[1]] = $Matches[2] }
    }
    if (-not ($values.host -and $values.user)) { throw "scripts/deploy.local needs host=... and user=... lines" }
    $host_ = $values.host
    $user = $values.user
    Write-Host "Deploy target from scripts/deploy.local (1Password skipped)" -ForegroundColor Green
    return
}

$env:OP_ACCOUNT = "my.1password.com"
$opItem = if ($env:HANDPAN_OP_ITEM) { $env:HANDPAN_OP_ITEM } else { "whatevernote deploy" }

# Read the credentials directly: op read prompts for sign-in if needed. Don't call `op whoami`
# first: redirecting its output corrupts the 1Password desktop-app IPC pipe on Windows.
$ErrorActionPreference = "Continue"
$host_ = op read "op://Private/$opItem/host" 2>$null
$opReadOk = $LASTEXITCODE -eq 0
$ErrorActionPreference = "Stop"

if (-not $opReadOk) {
    Write-Host "1Password not signed in, signing in..." -ForegroundColor Yellow
    op signin
    if ($LASTEXITCODE -ne 0) { throw "1Password sign-in failed (is the desktop app running, with CLI integration on?)" }
    $host_ = op read "op://Private/$opItem/host"
    if ($LASTEXITCODE -ne 0) { throw "Failed to read host from 1Password ($opItem)" }
}

$user = op read "op://Private/$opItem/user"
if ($LASTEXITCODE -ne 0) { throw "Failed to read user from 1Password ($opItem)" }

Write-Host "1Password: authenticated ($opItem)" -ForegroundColor Green
