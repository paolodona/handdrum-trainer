#!/usr/bin/env bash
# Deploy https://handpan.paolodona.com from Linux or macOS (docs/deploy.md).
# Usage: scripts/deploy.sh [preflight] [--skip-tests]
set -euo pipefail
cd "$(dirname "$0")/.."
. scripts/lib-deploy.sh
parse_args "$@"
compose="docker compose -f docker-compose.deploy.yml"
dir=/opt/handpan-production

if [ -n "$preflight" ]; then
  load_target
  remote "cd $dir && docker network inspect proxy >/dev/null && echo Server ready" || die "Pre-flight failed."
  exit 0
fi

require_pushed_main
run_gate
load_target
echo "=== Deploying $ref to handpan.paolodona.com ==="
remote "set -e; cd $dir; git fetch -q origin main; git merge -q --ff-only $ref; test \$(git rev-parse --short=12 HEAD) = $ref; export GIT_REF=$ref; $compose build; $compose up -d; docker image prune -f"

running() {
  seen=$(remote "cd $dir && $compose exec -T handpan wget -q -O - http://127.0.0.1/version.txt" 2>/dev/null || true)
  [ "$seen" = "$ref" ]
}
echo "Waiting for the container to report $ref..."
wait_until 60 running || die "Expected $ref, got: ${seen:-no answer}"
echo "Deployed $ref."
[ "$(curl -fsS -m 10 https://handpan.paolodona.com/version.txt 2>/dev/null || true)" = "$ref" ] ||
  echo "Warning: the public address does not serve $ref yet. Check DNS and the proxy host: docs/deploy.md."
