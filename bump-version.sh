#!/bin/sh
# Run before every push: stamps a new version so phones drop their cached copy.
set -e
cd "$(dirname "$0")"
V=$(date -u +%Y%m%d%H%M%S)
sed -i.bak -E "s/(v=|APP_VERSION=')[0-9]{12,14}/\1$V/g" index.html avatar.js lipsync.js rooms.js roomlight.js hud.js && rm -f *.bak
printf '{"v": "%s"}\n' "$V" > version.json
echo "version $V"
