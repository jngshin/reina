# Reina

Phone version of Reina, a companion character you talk to hands-free.
Open the GitHub Pages site in Chrome (or Safari) on iPhone, paste your own Claude API key once (it stays in that browser), tap "Talk to Reina" and speak.

`anthropic-sdk.js` is `@anthropic-ai/sdk` 1.23.0 bundled for the browser with esbuild.

## Voice

`voice.js` holds the two live ElevenLabs connections; `index.html` decides what to do with them.

- Listening: Scribe v3 Live with turn prediction, one connection per visit. Sound is only sent while someone is talking, because every second sent is billed. When the model thinks you are probably done, the reply is drafted; it is spoken only once the turn is confirmed, and undone if you carry on.
- Speaking: Eleven v4 Turbo over the text-to-dialogue WebSocket, one connection per reply. Settings has a switch back to Flash v2.5.
- If either fails, the app says so and uses the earlier path (Scribe v2 per phrase, then a small on-phone model run by @huggingface/transformers 4.3.2; Flash v2.5 for speech).

## Her 3D model

Reina's model is private. `models/reina.vrm.enc` is her VRoid model encrypted with AES-256-GCM (12-byte IV, then ciphertext). The app decrypts it in the browser with a key that is opened once on the phone through a private link (`#k=...`) and kept in that browser only. Without the key the app shows the drawn portrait. The viewer is `avatar.js` (three-vrm 3.6.1 + three.js 0.187.0 from jsDelivr).

Mood tags map to VRM expressions in `avatar.js`; custom expressions named `smug`, `blush` and `gum` are used if the model has them.

## Updating

Run `./bump-version.sh` before each push. The page checks `version.json` on load and when you come back to it, and reloads itself into the new version, so phones never stay on a cached copy.

## Murder mystery

`mystery.js` runs the game and `mystery-cases.js` holds two hand-written backup cases. The app writes each case ahead of time, has a second call solve it without the answer, and rejects it if that fails. Reina is only ever given the lines for the current turn, never the killer, until the case is over. The comment at the top of `mystery.js` explains how a case is built.
