#!/usr/bin/env bash
# Every check a deploy needs. Run by scripts/deploy.sh and scripts/deploy-production.ps1.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v npm >/dev/null || { echo "gate: npm is not installed" >&2; exit 1; }
npm test
echo "Gate passed."
