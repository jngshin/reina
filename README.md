# Reina

Phone version of Reina, a companion character you talk to hands-free.
Open the GitHub Pages site in Chrome (or Safari) on iPhone, paste your own Claude API key once (it stays in that browser), tap "Talk to Reina" and speak.

`anthropic-sdk.js` is `@anthropic-ai/sdk` 1.23.0 bundled for the browser with esbuild.

Listening opens the microphone once per visit and turns speech into text on the phone with a small speech model (Moonshine tiny, falling back to Whisper tiny) run by @huggingface/transformers 4.3.2 (loaded from jsDelivr). The model downloads once, then the browser caches it.
