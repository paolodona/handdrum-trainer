#!/bin/sh
# Copy the app to the server:  deploy/push.sh user@your-vps
set -eu
[ $# -eq 1 ] || { echo "usage: $0 user@host" >&2; exit 1; }
cd "$(dirname "$0")/.."
rsync -rtvz public/ "$1:/var/www/handpan/"
