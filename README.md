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

Hair movement is in `hair.js`: layered springs, a breeze, two loose wisps and a sliding shine. It attaches to whichever model loads, so nothing about it is stored in the model file.

Tie movement is in `tie.js`: the tie hangs from its knot as a short chain, stays off the shirt, and casts a soft shadow on it. `TIE` at the top holds the two strengths, medium and strong. It finds the tie by its material name (`_Tie_`), so outfits without one are untouched.

## Backgrounds

`rooms.js` puts a background behind her and sets the light she stands in. Each one is a painted picture in `rooms/` that slides slightly when she is spun, plus a soft glow over its lamps and a `-small` picture for the picker in Settings. The choice is kept in the browser as `reina-room`; the first in the list is the default. `roomlight.js` makes that light fall across her from its own side of the picture (`fall` in each room). `fire.js` plays simulated flames (`tools/rooms/flame.py`) over the painted campfire and makes its glow, and the light on her, flicker together.

The pictures were painted with Z-Image-Turbo (Apache 2.0, commercial use allowed) over rough versions of each room. `tools/rooms/paint.py` runs it, `paint-jobs.json` has the wording for every picture except the study, `lights.py` gives lamps and distant windows a natural glow, and `pack.py` softens the pictures slightly and writes the WebP files. When a picture changes, raise `V` in `rooms.js`.

All of them are made the newer way, at real size for the upright recording pages: `scene.py` lays the room out in Blender with the camera she is filmed with and also saves how far away everything is, `jobs.py` and `paint.py` paint over it twice (small, then 1664 x 1344), and `lens.py` puts the far view softly out of focus (`clear=` keeps leaves and thin things in front of it sharp). `scene.py park-day` and `jobs.py park-day:small` do the same for daylight, with no lamps. In a light pool's `glow`, `air` is how much of it also spills over her.

## Modes

She can be asked into a mode ("get into tour guide mode", "become my tour guide", "game mode") and out of it ("exit game mode", "back to normal"), or switched with the Modes button. `modes.js` holds each mode's name, the words that turn it on, the lines she says and the instructions she gets while it is on; the comment at its top says how to add one. The app does the switching and answers it itself, so she never claims a mode that isn't on. A small model call settles sentences the rules can't. While a mode is on, her everyday habits (quirks, news, questions about your plans) wait. Game mode also ends by itself when they turn down another round, stop a game, or talk about other things three messages in a row. Tour guide mode ends, camera included, when they say they're done or heading home; a pause or another subject never ends it. A mode ends after an hour's break, and a tour also when the page is reloaded.

Cooking mode (`cook.js`) has her watch you cook. While a call is on, a small photo goes to Claude Sonnet about every 12 seconds (slower while nothing moves, never without a call, at most 240 a cook), and each look does three things: it adds what it sees to the list of ingredients, notes what is going on, and may give her one remark, which she says by herself when nobody is talking. The list is kept by the app in `S.cook`, not by the chat, so it lasts the whole cook, a fresh take on the filming page and four hours of pauses. "What do you think I'm making?" is answered from the whole list, "what ingredients have I used?" reads it back, and "I want something healthy with protein" gets a dish with amounts, then one step each time you say "next". "Tell me in ten minutes" sets a timer. "Stop commenting", "talk less" and "comment more" set how much she says. It ends, camera included, when you say you're done cooking, when she sees you eating, or after six minutes without a kitchen in sight. Looks, remarks and drops are saved in the session file as `cook`. `node tests/cook.mjs` runs a whole cook with a clock of its own. The light glasses page has no room for it.

The rain (`rain.js`): during a call she asks the National Weather Service (free, no key, United States only) about the area, with the position rounded to one decimal, about 10 km, and never more. On the Camera page, when rain is about or nothing is known, a photo goes to Claude Sonnet at most every 3 minutes (14 a visit) to see whether it is really falling. She keeps the two apart: she only says she sees rain when a photo showed it. Umbrella mode ("open your umbrella", "put your umbrella away") is in the same file, the umbrella in `umbrella.js`, made only when first needed. The light glasses page has neither: no room. Tests: `node tests/rain.mjs`. The Party hat button on the Camera page puts a New Year's hat on her (`hat.js`: a pink party hat that goes down around her head, with the coming year on the front, also made only when needed; it stays on for 12 hours, and her umbrella's pole gets 6.5 cm longer meanwhile, so the hat fits under it). Once they say it rains, or a photo shows it, `shower.js` draws faint streaks between the phone and her and splashes on her umbrella (she is drawn on top of the camera's picture, so real rain only ever falls behind her); a station's report alone doesn't start it.

Switches are saved in the session file (`modes`, and replies per mode in `modeTurns`) and marked in the transcript. `node tests/modes.mjs` checks which sentences switch what.

## Listening mode

They sing and she listens. "Listening mode", "karaoke mode", "can I sing you something?" or a yes after she has offered turns it on. Asked to sing, or about karaoke, she says she can't sing but would be happy to listen.

`listen.js` decides, for each stretch of sound, whether it was singing or talking. Its ear measures how much of the voice sits on held notes; when that isn't clear, a small model call reads the words. Talk before the song gets a normal, short answer. Once a song has started she says nothing. After 2.3 seconds of quiet a small call asks whether that was a natural end, and after 5.5 seconds it is over either way; talking to her ends it at once. She then gives a compliment based only on the words and what the ear measured, and asks what the song was unless they had said. The lyrics go into that one answer's instructions and are not saved.

`node tests/listen.mjs` checks all of this with made-up voices, a turned clock and a stand-in for the model.

Any real question, on any subject, gets her answer first and then the reason that decides it; hellos and small talk stay short. A product shown to the camera or asked about by name is searched once (ingredients, reviews, price) before she judges it, and follow-ups keep her first verdict. On the filming pages every recording starts its own chat. `node tests/insight.mjs` checks the rules.

## In the car, with the radio on
While you ride with her (Passenger seat, or you said you're driving or in the car), `radio.js` keeps the car's speakers apart from you. It measures how loud the radio is; only a voice clearly louder than that can stop her. A finished line that might be the radio goes to a small Haiku call with her last line, which says who it was for and picks your words out if lyrics are mixed in. What is dropped is in the session log under `heard`, as "radio" or "other". Test: `node tests/radio.mjs`.

## Tour guide

`tour.js` lets her see through a camera. Tour guide mode opens the phone's back camera and position, puts the view behind her and moves her to the corner. Without a camera the mode still works from what you tell her. When you ask about something in view, one careful look (Claude Opus 5.6) works out which place it is from the photo, the street and Wikipedia's list of places nearby. Her facts then come only from that place's Wikipedia article, and if the look isn't sure she says so. Other questions reuse the last look. "What's around here?" and places nearby asked for by name are answered from Wikipedia alone, without a photo.

The photo and position come from a "source", described at the top of `tour.js`. `phoneSource` is the phone's; Ray-Ban glasses would be a second one with the same four functions. Street names come from OpenStreetMap's Nominatim, which is meant for light use, so a public release needs its own address service.

## Glasses and filming

`hud.js` shows her the way smart glasses would. `?hud=1` is the page for the glasses themselves: a square, black page (black is clear on those displays) laid out for the 600 x 600 Meta Ray-Ban Display, where a pinch (Enter) starts talking and a swipe up (ArrowUp) turns on the camera or asks about what's in view. It has only been run in a desktop browser, not on real glasses. `?film=1` adds the same picture over the phone's camera or a chosen video in a 9:16 frame and records it with sound; "Through glasses" adds a plain dark frame around the lens. "Move her" sets where she stands, her size and how much of her body shows (drag, pinch, sliders or presets), remembered in the browser. Takes are kept in the browser (IndexedDB `reina-takes`) until deleted. `?studio=1` is the same recorder without a camera: only her, filling the frame in one of her rooms (the phone version of `?clip=1`), with a "Room" button. `?space=1` stands her life-size in the room you're in, seen through the phone's camera: she walks to where you tap, turns to face you, talks and can be recorded. On an iPhone the place of the phone in the room comes from the 8th Wall engine (free binary from jsDelivr with its own licence and credit, `space.js`), on a headset with WebXR from the headset itself. It knows the floor, not the furniture, and has only been run with a simulated phone and a simulated Quest 3. The conversation there is live; the view through the lens is simulated (she is drawn more solid than a real display could make her, see `SOLID`).

The switch at the top (`.views` in `index.html`) goes between the chat page, `?space=1` (Camera), `?studio=1` (Study) and `?film=1` (Ray-Ban). Each opens as a page of its own in place of the last one, so a phone never holds two at once; the conversation and the takes carry over, and it is hidden while a take is recorded. After a swap the microphone and camera start again with a tap.

On the Camera page her light comes from the room itself. `sense.js` reads the camera's picture about once a second, remembers how bright each direction was, and from that sets where her light comes from, its colour, how bright she is and how her shadow falls. In sunshine the sun's place comes from the time, the position (only if already allowed) and the iPhone's compass; whether she stands in it, from the ground at her feet beside the sky. `node tests/sense.mjs` checks it in pretend rooms. What it found is in the session log under `room.light`.

She also feels that room (`feel.js`). A lamp going out makes her stop, look up and then at you, with a "Really?" if nobody is talking; she gets darker with the room. Sun in her face makes her squint. A phone closer than about half a metre to her face makes her lean back and give you a look (`NEAR`). None of it happens while she rides in a car. `node tests/feel.mjs` checks it.

On the Camera page her voice comes from where she stands and her shoes are heard on the floor. `sound.js` does both: quieter when she's far, to the left or right in earbuds, in a take too. Footsteps come from the landings `walk.js` and `beside.js` plan, so each lands with her foot; Footsteps in Settings, or the button of that name on the page, turns them off. `onFrame()` in `index.html` knows when one is sounding, so the microphone doesn't take it for you. The step sounds (`sounds/steps.wav`) are made from recordings by Kenney (kenney.nl, CC0). `node tests/sound.mjs` checks where and when.

## Light glasses page

`lens/` is the version meant for the real Meta Ray-Ban Display, where the 3D model is far too heavy. She is drawn from small pictures filmed from that model: `node tools/glasses/render.mjs` makes them (its top comment says how; run it again whenever her look changes) and `lens/figure.js` puts them together, with her mouth following her words. `figure.js` and the pictures know nothing about web pages or glasses, so an iPhone app could use them too. Only her navy outfit is filmed.

How she thinks isn't copied: `lens/main.js` opens the phone app out of sight (`?brain=1`), which then does the memory, listening and voice, and leaves the drawing to the page around it (`LENS` in `index.html`). There her voice arrives as MP3, because the glasses' link is about 500 kbit/s, and the on-phone speech model, room pictures and audio recording are left out. When the page is put away, the microphone is released.

`lens/pair.html`, opened on the phone, hands the keys and her memory to the glasses as a series of QR codes read by the glasses' camera, so no key is ever in an address or on a server. It is a one-time copy: memories made on one device don't reach the other. `lens/check.html` (swipe down) tests Claude, voice, microphone and staying awake one by one, and shows delays and exact errors.

`node tests/lens.mjs` checks it in a desktop browser slowed to the glasses' stated connection. It has not been run on real glasses.

## Updating

Run `./bump-version.sh` before each push. The page checks `version.json` on load and when you come back to it, and reloads itself into the new version, so phones never stay on a cached copy.

## Murder mystery

`mystery.js` runs the game and `mystery-cases.js` holds two hand-written backup cases. The app writes each case ahead of time, has a second call solve it without the answer, and rejects it if that fails. Reina is only ever given the lines for the current turn, never the killer, until the case is over. The comment at the top of `mystery.js` explains how a case is built.
