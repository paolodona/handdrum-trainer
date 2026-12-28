# One-time server setup (docs/deploy.md): clones the repo into /opt/handpan-production.
# Safe to run again. The repo is public, so the server needs no deploy key.
# Usage: scripts/setup-server.ps1

$ErrorActionPreference = "Stop"
$deployDir = "/opt/handpan-production"
$repo = "https://github.com/paolodona/handdrum-trainer.git"

. "$PSScriptRoot/op-auth.ps1"
# Exit codes are checked below. Under "Stop", Windows PowerShell 5.1 turns redirected native stderr into an error.
$ErrorActionPreference = "Continue"

$script = "set -e && docker network inspect proxy >/dev/null && { test -d $deployDir/.git || { sudo -n mkdir -p $deployDir && sudo -n chown `$(id -un) $deployDir && git clone -q -b main $repo $deployDir; }; } && git -C $deployDir log --oneline -1"
ssh -T -n -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new "$user@$host_" $script
if ($LASTEXITCODE -ne 0) { Write-Host "Server setup failed (exit code $LASTEXITCODE)" -ForegroundColor Red; exit 1 }
Write-Host "Server ready: $deployDir" -ForegroundColor Green
