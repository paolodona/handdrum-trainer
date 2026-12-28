# Deploy Soft Hands to https://handpan.paolodona.com (docs/deploy.md).
# Usage: scripts/deploy-production.ps1 [-SkipTests]
#
# 1. Refuses any branch but main, a dirty tree, unpushed commits, or a main behind origin/main:
#    the VPS builds what is on origin/main.
# 2. Runs the tests (npm test) unless -SkipTests.
# 3. Over SSH: fast-forward to exactly the tested commit, build the image with GIT_REF, restart the stack.
#    No `docker system prune`: it would also clear the build cache of the other stacks on the shared box.
# 4. Asks the container for /version.txt until it reports the deployed commit, then looks once at the
#    public address, for information.
param([switch]$SkipTests)

$ErrorActionPreference = "Stop"
$deployDir = "/opt/handpan-production"
$publicUrl = "https://handpan.paolodona.com/version.txt"
$compose = "docker compose -f docker-compose.deploy.yml"

Set-Location (Join-Path $PSScriptRoot "..")

$branch = git rev-parse --abbrev-ref HEAD
if ($branch -ne "main") { Write-Host "On branch '$branch': deploys only go from main." -ForegroundColor Red; exit 1 }
git fetch -q origin main
if (git status --porcelain) { Write-Host "Uncommitted changes: commit and push first." -ForegroundColor Red; exit 1 }
if ((git rev-list --count origin/main..HEAD) -ne "0") { Write-Host "Unpushed commits: git push first." -ForegroundColor Red; exit 1 }
if ((git rev-list --count HEAD..origin/main) -ne "0") { Write-Host "origin/main is newer: git pull first." -ForegroundColor Red; exit 1 }
# A fixed length, so the PC and the VPS abbreviate the same way.
$expectedRef = git rev-parse --short=12 HEAD

if (-not $SkipTests) {
    Write-Host "=== Tests (npm test) ===" -ForegroundColor Cyan
    $ErrorActionPreference = "Continue"
    npm test
    if ($LASTEXITCODE -ne 0) { Write-Host "Tests failed: not deploying." -ForegroundColor Red; exit 1 }
}

. "$PSScriptRoot/op-auth.ps1"
# Exit codes are checked below. Under "Stop", Windows PowerShell 5.1 turns redirected native stderr into an error.
$ErrorActionPreference = "Continue"

Write-Host "=== Deploying $expectedRef to PRODUCTION (handpan.paolodona.com) ===" -ForegroundColor Red
$script = "set -e && cd $deployDir && git fetch -q origin main && git merge -q --ff-only $expectedRef && test `$(git rev-parse --short=12 HEAD) = $expectedRef && export GIT_REF=$expectedRef && $compose build && $compose up -d && docker image prune -f"
# -T: a tty (-t) hangs on Windows.
ssh -T -n -o StrictHostKeyChecking=accept-new "$user@$host_" $script
if ($LASTEXITCODE -ne 0) { Write-Host "Deploy failed! (exit code $LASTEXITCODE). Roll back: docs/deploy.md" -ForegroundColor Red; exit 1 }

Write-Host "Waiting for the container to report $expectedRef..." -ForegroundColor Cyan
$probe = "cd $deployDir && $compose exec -T handpan wget -q -O - http://127.0.0.1/version.txt"
$deadline = (Get-Date).AddSeconds(60)
$seen = $null
while ((Get-Date) -lt $deadline) {
    $seen = ssh -T -n -o ConnectTimeout=5 -o BatchMode=yes -o LogLevel=ERROR "$user@$host_" $probe 2>$null
    if ($seen -eq $expectedRef) { break }
    Start-Sleep -Seconds 3
}
if ($seen -ne $expectedRef) {
    Write-Host "Verification failed: expected $expectedRef, got '$seen'." -ForegroundColor Red
    Write-Host "  Logs: ssh $user@$host_ 'cd $deployDir && $compose logs --tail 100 handpan'" -ForegroundColor DarkGray
    exit 1
}
Write-Host "Deployed $expectedRef." -ForegroundColor Green

try {
    $pub = (Invoke-WebRequest -Uri $publicUrl -UseBasicParsing -TimeoutSec 10).Content
    if ("$pub".Trim() -eq $expectedRef) { Write-Host "Public address serves $expectedRef." -ForegroundColor Green }
    else { Write-Host "Public address answers, but not with $expectedRef : $publicUrl" -ForegroundColor Yellow }
} catch {
    Write-Host "Public address did not answer ($publicUrl). Check DNS and the proxy host: docs/deploy.md." -ForegroundColor Yellow
}
exit 0
