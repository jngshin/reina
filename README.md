# Reina

Phone version of Reina, a companion character you talk to hands-free.
Open the GitHub Pages site in Chrome (or Safari) on iPhone, paste your own Claude API key once (it stays in that browser), tap "Talk to Reina" and speak.

`anthropic-sdk.js` is `@anthropic-ai/sdk` 1.23.0 bundled for the browser with esbuild.

Listening opens the microphone once per visit and turns speech into text on the phone with a small speech model (Moonshine tiny, falling back to Whisper tiny) run by @huggingface/transformers 4.3.2 (loaded from jsDelivr). The model downloads once, then the browser caches it.

## Her 3D model

Reina's model is private. `models/reina.vrm.enc` is her VRoid model encrypted with AES-256-GCM (12-byte IV, then ciphertext). The app decrypts it in the browser with a key that is opened once on the phone through a private link (`#k=...`) and kept in that browser only. Without the key the app shows the drawn portrait. The viewer is `avatar.js` (three-vrm 3.6.1 + three.js 0.187.0 from jsDelivr).

Mood tags map to VRM expressions in `avatar.js`; custom expressions named `smug`, `blush` and `gum` are used if the model has them.

Hair movement is in `hair.js`: layered springs, a breeze, two loose wisps and a sliding shine. It attaches to whichever model loads, so nothing about it is stored in the model file.

## Backgrounds

`rooms.js` puts a background behind her and sets the light she stands in. Each one is two WebP pictures in `rooms/`: `far` (the view) and `near` (the room, see-through where the view shows), which slide slightly against each other when she is spun. There is a wide pair and a `-tall` pair for upright windows, plus a `-small` picture for the picker in Settings. The choice is kept in the browser as `reina-room`; the first in the list is the default.

All of them share one look, the soft evening painting of the night study. `tools/rooms/study.py` paints the study. The others are rendered with Blender by `tools/rooms/rooms.py`, then softened to match by `soft.py`; `pack.py` writes the WebP files (`pip install bpy pillow numpy`). When a picture changes, raise `V` in `rooms.js`.

## Updating

Run `./bump-version.sh` before each push. The page checks `version.json` on load and when you come back to it, and reloads itself into the new version, so phones never stay on a cached copy.

## Murder mystery

`mystery.js` runs the game and `mystery-cases.js` holds two hand-written backup cases. The app writes each case ahead of time, has a second call solve it without the answer, and rejects it if that fails. Reina is only ever given the lines for the current turn, never the killer, until the case is over. The comment at the top of `mystery.js` explains how a case is built.
