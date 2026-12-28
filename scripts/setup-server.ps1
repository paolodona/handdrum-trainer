# One-time server setup (docs/deploy.md): clones the repo into /opt/handpan-production.
# Run it in your own terminal: creating the folder under /opt asks for the sudo password on the server.
# Safe to run again. The repo is public, so the server needs no deploy key.
# Usage: scripts/setup-server.ps1

$ErrorActionPreference = "Stop"
$deployDir = "/opt/handpan-production"
$repo = "https://github.com/paolodona/handdrum-trainer.git"

. "$PSScriptRoot/op-auth.ps1"
# Exit codes are checked below. Under "Stop", Windows PowerShell 5.1 turns redirected native stderr into an error.
$ErrorActionPreference = "Continue"

# -t: sudo needs a terminal to ask for the password. Skipped when the folder is already there and yours.
$mkdir = "test -w $deployDir || { sudo mkdir -p $deployDir && sudo chown `$(id -un) $deployDir; }"
ssh -t -o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new "$user@$host_" $mkdir
if ($LASTEXITCODE -ne 0) { Write-Host "Could not create $deployDir (exit code $LASTEXITCODE)" -ForegroundColor Red; exit 1 }

$clone = "set -e && docker network inspect proxy >/dev/null && { test -d $deployDir/.git || git clone -q -b main $repo $deployDir; } && git -C $deployDir log --oneline -1"
ssh -T -n -o ConnectTimeout=10 "$user@$host_" $clone
if ($LASTEXITCODE -ne 0) { Write-Host "Server setup failed (exit code $LASTEXITCODE)" -ForegroundColor Red; exit 1 }
Write-Host "Server ready: $deployDir" -ForegroundColor Green
