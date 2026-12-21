# Reina

Phone version of Reina, a companion character you talk to hands-free.
Open the GitHub Pages site in Chrome (or Safari) on iPhone, paste your own Claude API key once (it stays in that browser), tap "Talk to Reina" and speak.

`anthropic-sdk.js` is `@anthropic-ai/sdk` 1.23.0 bundled for the browser with esbuild.

Listening opens the microphone once per visit and turns speech into text on the phone with a small speech model (Moonshine tiny, falling back to Whisper tiny) run by @huggingface/transformers 4.3.2 (loaded from jsDelivr). The model downloads once, then the browser caches it.

## Her 3D model

`models/reina.vrm` is the model the app shows (three-vrm 3.6.1 + three.js 0.187.0, loaded from jsDelivr). Until Reina's own model is ready it is pixiv's `VRM1_Constraint_Twist_Sample.vrm` from the three-vrm repository (VRM Public License 1.0: redistribution and modification allowed, credit not required). To swap in her real model, replace `models/reina.vrm` with her VRoid export (VRM 1.0 or 0.x). If the model can't load, the app falls back to the drawn portrait.

Mood tags map to VRM expressions in `avatar.js`; custom expressions named `smug`, `blush` and `gum` are used if the model has them.
