# 22 · A landing page of its own, a narrated demo, the fault simulator, and a solid AI layer

The request: the prototype still needs features with real value and a high-tech feel. Specifically:
- a *Watch the demo* that plays the real app by itself and explains each feature, how to use it and its value, through one example, with a high-quality voice in perfect sync with the picture
- a landing page separate from the app, without the big white box over the hero
- an AI layer (Lyzr) that is solid, well structured and easy to connect

The phased prompt was posted in the conversation; this is what was built from it.

## Phase 1: the landing page (`/`)

**Routing.** The app moved into a route group, `src/app/(app)/`, whose layout carries the header, the setup row and `<main>`. The landing page lives in `src/app/(site)/` with a shell of its own: a translucent bar with *Watch the demo* and *Open the app*.

**The hero.**
- The 3D flight into Loom 03's bearing now fills the screen.
- The headline sits on a soft paper scrim instead of a white card: from the left on desktop, from the bottom on phones.

**Under the hero:**
1. the problem in three sourced numbers
2. how it works in four steps
3. six feature cards with screenshots, each opening its page in the app
4. the same fortnight with and without NAADI, from the model
5. a dark closing section with the two actions

The old scroll story is still there, at `/story`.

## Phase 2: Watch the demo

**The script.** `npm run demo:script` writes `src/lib/demo/narration.json` from the model, so every number said is the number on screen. It holds 20 lines: an opening, six chapters, twelve scenes and the ending. Each line has a caption and a spoken form, with rupees, hertz and dates in words (₹21,308 is read as "twenty-one thousand three hundred eight rupees").

**The voice.** `scripts/demo-voice.py` renders each line with **Kokoro-82M** (Apache-2.0, voice `af_heart`) to `public/demo/voice/*.mp3`. It writes `manifest.json` with each clip's exact duration: 211 s of narration, 1.6 MB in all.
- Phoneme hints fix the pronunciation of NAADI and Ichalkaranji.
- Unchanged lines are skipped on a re-run.

**Sync** ([`voice.ts`](../src/lib/demo/voice.ts), [`Tour.tsx`](../src/components/tour/Tour.tsx)):
- A scene starts its clip and its actions together, and ends only when both are done.
- Actions are short (navigate, scroll, point, press); the clip sets the pace.
- Captions light word by word from the clip's playback position.

**Controls:**
- Pause (also on any key or click), Skip, Sound on or off, and Stop.
- `&loop=1` loops it for a kiosk.
- The demo plays the default setup and restores the visitor's afterwards.

**Fallback.** If a clip is missing, or the browser blocks sound, the same clock runs silently with captions. There is no robotic browser voice.

**Ways in:**
- **The landing page:** the hero, the bar and the closing section.
- **The address:** `/?demo=1`, `/?film=1` or `/?tour=1`.

## Phase 3: the fault simulator (`/simulate`)

**What you control:**
- a fault: outer race, inner race, starved grease, unbalance, misalignment or looseness
- its severity
- the shaft speed

**What responds:**
- **A 3D bearing** ([`sim/bearing.ts`](../src/lib/sim/bearing.ts)), turning 40× slower than life and showing what the fault physically is:
  - a spall in the load zone that flashes as each ball crosses it
  - an inner-race spall turning with the shaft
  - discoloured, rough races for starved grease
  - a heavy spot and an orbiting shaft for unbalance
  - a tilting shaft for misalignment
  - a rattling housing for looseness
- **The envelope spectrum**, recomputed by `envelopeSpectrum(seed, severity, family, rpm)`: the same physics as every card, now with an optional shaft speed.
- **A signature match** ranking the six families by how far their tones rose over the healthy baseline, with NAADI's reading (inside normal, watch or act).
- **Hear the fault** against **Hear it healthy**.

## Phase 4: the AI layer, made solid

| Piece | What |
|---|---|
| [`lyzr.ts`](../src/lib/ai/lyzr.ts) | Configuration read per call. `lyzrProblems()` reports, in plain words: a key without agents, agents without a key, a malformed id, a bad cap, a bad endpoint. Distinct reasons: `not-configured`, `cap`, `auth`, `rate-limit`, `timeout`, `network`, `empty` and `api`. One retry, only for network or 5xx errors. The reply text is read from whichever field the API uses. |
| [`ratelimit.ts`](../src/lib/server/ratelimit.ts) | Per-visitor limits on `/api/ask` (12 a minute), `/api/translate` (20) and `/api/narrate` (10), under the daily cap |
| `npm run lyzr:check` | One tiny call per configured agent. Prints the reply, the time and the reply's fields, which confirms the format before any spending. |
| `npm run test:ai` | 23 offline checks with the API mocked: reply parsing, configuration problems, the request shape, retries, auth, rate limits, timeouts, empty replies, the cap, the number check (Devanagari digits included), retrieval and string ids. Runs in CI. |
| `/api/health` | Lyzr's readiness per agent, today's calls against the cap, and any configuration problems |
