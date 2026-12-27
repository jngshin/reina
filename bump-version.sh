#!/bin/sh
# Run before every push: stamps a new version so phones drop their cached copy.
set -e
cd "$(dirname "$0")"
V=$(date -u +%Y%m%d%H%M%S)
sed -i.bak -E "s/(v=|APP_VERSION=')[0-9]{12,14}/\1$V/g" index.html avatar.js lipsync.js rooms.js roomlight.js hud.js space.js walk.js stance.js beside.js seat.js && rm -f *.bak
sed -i.bak -E "s/(v=|data-v=\"|const V = ')[0-9]{12,14}/\1$V/g" lens/*.html lens/*.js && rm -f lens/*.bak
printf '{"v": "%s"}\n' "$V" > version.json
echo "version $V"
# the glasses run a packed copy of the app (lens/*.bin): pack it again, or they keep the older Reina
node tools/glasses/build.mjs
