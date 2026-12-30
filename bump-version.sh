#!/bin/sh
# Run before every push: stamps a new version so phones drop their cached copy.
set -e
cd "$(dirname "$0")"
V=$(date -u +%Y%m%d%H%M%S)
sed -i.bak -E "s/(v=|APP_VERSION=')[0-9]{12,14}/\1$V/g" index.html avatar.js lipsync.js rooms.js roomlight.js hud.js space.js sound.js walk.js stance.js beside.js seat.js sense.js feel.js modes.js hide.js hide-worker.js umbrella.js shower.js hold.js drive.js && rm -f *.bak
sed -i.bak -E "s/(v=|data-v=\"|const V = ')[0-9]{12,14}/\1$V/g" lens/*.html lens/*.js && rm -f lens/*.bak
for M in reina reina-room; do H=$(sha256sum models/$M.vrm.enc | cut -c1-10); sed -i.bak -E "s/(models\/$M\.vrm\.enc\?h=)[0-9a-f]+/\1$H/g" index.html && rm -f index.html.bak; done # her model is downloaded again only when it changed
printf '{"v": "%s"}\n' "$V" > version.json
echo "version $V"
sed -i.bak -E "s/(v=)[0-9]{12,14}/\1$V/g" followups.js && rm -f followups.js.bak
# the glasses run a packed copy of the app (lens/*.bin): pack it again, or they keep the older Reina
node tools/glasses/build.mjs
