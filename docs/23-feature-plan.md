# 23 · Next features: refined for NAADI

A refinement of the feature ideation of 2 December 2026, checked against the code as it stands
(after the hardening pass: commits a79036c … a38ce32). Every feature here turns a number NAADI already
computes into something a person can see, hear or touch. Where an idea assumed something the code
does not do, the gap is named under **What is new**.

## The rules every feature keeps

- **Point paper and ink.** No glow, bloom, particles or holographic blue. Colour only for watch and
  act. Stepped motion. 0–2 px radii. Anek and Martian Mono only (DESIGN.md).
- **No number the model does not compute.** If a feature shows a value, its source file is named
  below. A judge who asks "where does that come from?" gets a file and a line.
- **The owner's decision stays one tap away.** Nothing new may cover the DecisionDock, the bottom nav
  or the tour panel on a phone.
- **The phone budget holds.** Landing JS before first paint ≤ 250 KB, first paint ≤ 2.5 s on Fast 3G
  (`scripts/perf-budget.mjs`). Every feature below is code-split and loads on demand; none adds to the
  landing or to `/floor`'s first load.
- **हिं / मरा, offline and reduced motion.** New strings go in `src/lib/text/*` (English in the
  section file, Hindi and Marathi in `.hi.ts` / `.mr.ts`, marked `needs native review`), and
  `check:i18n` stays at 0. Each feature says what it does offline, without WebGL and under
  `prefers-reduced-motion`.

## The people it is for

- **The owner.** A powerloom shed in Ichalkaranji (or a flour mill, or a pump shed). Cheap Android
  phone, mobile data, reads Hindi or Marathi. He makes one decision: approve the repair, or not now.
- **The mistri.** He does the repair and needs to know where to put the spanner and the sensor.
- **The weaver, Sunita K.** She noticed it first, by ear: her voice note "खट-खट आवाज येतोय" is
  evidence term e3, arriving on card 55 (`NOTE_K` in `decide.ts`). NAADI's change alarm fired many
  cards earlier (`loom.ph.alarm`). That gap is the product's story, and two features below let a
  person *hear* it.
- **The judge.** Has five minutes and a laptop or a phone, and will ask where a number comes from.

---

## 0 · Fix first: the shed leads `/floor` (half a day, do before anything else)

**Now:** on desktop `/floor` opens with the card table (`.region.cards` in `FloorView.tsx`), and the
shed twin starts near the bottom of the first screen.

**Change:**
- Desktop (≥ 1100 px): the shed is the first full-width view, at 100svh minus the header and setup
  bar. The card record becomes a drawer pinned to the bottom edge, showing the last 12 cards of every
  machine (one row each, about 120 px tall). Drag it up, or press `R`, to open the full record over
  the lower half of the shed. The Next decision panel stays in its right-hand column.
- Phone (≤ 720 px): unchanged, decision first. The dock and the bottom nav already put Approve within
  reach; the shed stays below the readout.
- Selecting a row in the drawer flies the camera to that machine (the existing `select`).

**Acceptance:** at 1440×900 the shed fills the first screen and the dock and decision panel are
visible. `check:touch`, `check:overflow` and `check:nowebgl` still pass, and without WebGL the
drawer opens by default.

---

## Signature features (any one can carry the demo)

### 1 · नाडी परीक्षा: the stethoscope (2–3 days)

*Nadi pariksha* is the Ayurvedic reading of the pulse by touch. NAADI is named after it, so this is
the name made literal: you put a stethoscope on a machine and read its pulse.

**What it looks like**
- On the shed floor, press **Listen** (or hold `L`). The cursor becomes a stethoscope chest-piece:
  an ink line drawing, a circle and a tube. It is not brass and it does not glow; it stays in ink, to
  keep the identity.
- Every running machine sounds from its place in the shed. Nearer is louder, and orbiting the camera
  swings it between your ears. The healthy looms make a low, even hum; Loom 03 carries a knock.
- Rest the chest-piece on a machine and the others fade under it, to −24 dB over 400 ms (stepped).
  Rest it on Loom 03's drive-end housing (the `de` point from `focusOf`) and a small ink scope draws
  beside the cursor: the raw signal, then the envelope.
- Press **Demodulate**: the broadband hum drops away and you hear the impacts alone.
- **Slow ×20** spreads them out, so ~86 knocks a second become about 4: an unmistakable *khat … khat …
  khat*. The scope marks each one, and its readout gives the BPFO the model computes for this
  bearing at the measured speed (≈ 85.9 Hz at 1,436 rpm). The readout is never typed in by hand.
- **Hear the fortnight:** scrub the replay with the stethoscope on Loom 03. The knock is absent in the
  first week and rises out of the hum card by card. On the card where NAADI's alarm fired, the ink
  scope ticks once and says "NAADI heard it here". On card 55 it says "Sunita heard it here", in her
  words from `note.mr`. The gap between the two is the product's argument, and you hear it.

**A correction to the original idea:** a phone speaker cannot reproduce an 85 Hz tone (most roll off
below about 200–300 Hz). The sound to play is not a sine at the fault frequency but the
**high-band ringing that the impacts excite**, about 3 kHz, in bursts repeating at the fault
frequency. That is what a bearing really sounds like, it is audible on any phone, and it is what
`synth('now')` already makes.

**Who it is for**
- Judges get "listening to machines" in five seconds.
- Workers and owners learn the sound of a failing bearing.
- The film gets its best shot: "Close your eyes. Which machine is failing?"

**Built on**
- `src/lib/audio/synth.ts` (`synth('base' | 'now' | 'env', dur, family)`)
- the machine positions and `focusOf(id).de` in `src/lib/twin/engine.ts`
- `familyTones` and `defectFactors` in `src/lib/model/physics.ts`
- `asOf` and `spectrumAt` in `src/lib/model/replay.ts` (severity per card)

**What is new**
- `src/lib/audio/shed-sound.ts`: one `AudioContext`, one looping `AudioBufferSourceNode` and one
  `PannerNode` (HRTF) per machine, a listener that follows the camera, and per-machine gain from
  severity at the replayed card.
- Only the hero machine has a fault family today. The others play the healthy `synth('base')`, or,
  for a machine with a profile (`shed.others[id]`), the family its rule implies: belt slip `BLT-02`
  gives 1× and harmonics, cavitation `PMP-CAV-01` gives broadband. Map the rule to a family in
  one small table.
- The chest-piece cursor and the ink scope are an SVG overlay.

**Phone, offline, accessibility**
- On a phone, press and hold a machine to listen; a "Use headphones for direction" hint shows once.
- Audio starts only on a user gesture (browser autoplay rules), and nothing plays until **Listen** is
  pressed.
- Works offline: everything is synthesised, with no audio files.
- Without WebGL, a 2D plan of the shed (the card record's machine order) takes the place of the
  floor, with stereo pan only.
- The scope is `aria-hidden`; a live region says "Loom 03 drive end: impacts at 85.9 Hz, the outer
  race."

**Acceptance**
- With the stethoscope on Loom 03, the scope's interval between knocks is 1/BPFO within 1%. Measure
  it from the rendered buffer, not from the label.
- On a card before `ph.onset`, the knock is below the hum (an energy ratio test).
- On a 360×800 Android phone's speaker the knock is audible (a manual check with the device's own
  speaker), and the landing budget is unchanged.

### 2 · The week loom: futures you can see and a repair you can drag (3–4 days)

This merges the original "Futures that fork" and "Week as cloth" ideas, because they show the same
decision. The cloth is the calendar and the forking threads are the forecast, woven into it.

**What it looks like**
- On the case file, below the wear forecast: the next 12 days as a band of woven cloth. Days are warp
  threads; the weft is hours.
  - **Shifts** are dense weave.
  - **The Sunday off** is loose weave.
  - **Thursday's scheduled power cut** (14:00–18:00) is a real gap in the cloth, but only when the
    setup's power is `scheduled`. Change the setup bar and the gap closes.
- Out of "now", 40 thin ink threads run forward, Loom 03's possible futures. Each thread is one draw
  of the Monte Carlo forecast. It rises in degradation and ends in a knot where that future reaches
  the failure level. The threads pass from slate through amber to vermilion as they cross the watch
  and act levels (`WATCH_AT` and `ACT_AT`). The P10, P50 and P90 threads are drawn heavier.
- **Drag the repair**, a small punched card, along the cloth. While dragging:
  - threads that fail before it stay vermilion and knot; threads that reach the card turn back to slate
  - beside it, the chance of failing first counts to the value at that time, e.g. "9%"
  - the expected cost redraws as a curve along the cloth's top edge, with its minimum marked
- The card snaps to the power-cut gap, where lost output is ₹0, and to the four windows the agents
  price.
- Release it and the window you chose is what **Approve** books. If you stop between windows, NAADI
  shows the nearest priced window and says why ("Thu 14:00, power cut: ₹0 lost output").

**Who it is for:** the owner. "About 6.6 days left (P10–P90 …)" becomes threads he can watch fail or
survive. For judges, it shows the uncertainty is modelled, not one number with a coloured badge.

**Built on**
- `rul()` and `costs()` in `src/lib/model/decide.ts`
- `WearForecast.tsx` (the same axes and log scale)
- `CostWindows.tsx`
- the cutoff days and power cut in `activeSetup()`
- the loom-warp `Backdrop` (Waves), which is already a loom's warp: the cloth is its continuation, so
  the metaphor is not new to the page

**What is new (honest gaps)**
- `rul()` draws 2,000 futures but keeps only the sorted failure times; it does not keep the paths.
  Add an optional `paths: 40` argument that also returns the first 40 draws' `(b, a, d)`. Each path
  is `d(t) = d·e^{b·t + a·t²}`. This is additive: `q`, `cdf`, P10, P50 and P90 are unchanged, and
  `test:model` must pass untouched.
- Today the windows are four fixed choices (`now`, `thu`, `sun`, `rtf`). Dragging needs a continuous
  `costAt(t)` built from the same parts:
  - `F(t) = r.cdf(t)`
  - `E(t) = F·unplanned + (1−F)·(planned + lostH(t)·perH)`
  - `lostH(t)` is a calendar of shifts, Sunday and the cut
  Put it in a new `src/lib/model/calendar.ts` and test it against `costs()` at the four windows to
  the rupee.
- Approve stays bound to the four agent-priced windows, so the agents' drafts and the ledger do not
  change.

**Phone, offline, accessibility**
- On a phone the cloth is vertical (days run down the screen) and the repair card is dragged with a
  thumb. A list of the four windows sits under it, so the decision never depends on dragging.
- Arrow keys move the card by an hour and Shift+arrow by a day; the live region reads "Thu 19 Nov,
  14:00 · 9% fails first · ₹5,080". `useChartKeys` does this already.
- Under reduced motion the threads appear at once, without being drawn.

**Acceptance**
- `costAt` equals `costs().windows[i].E` at each of the four windows.
- The fraction of the 40 threads that knot before the card is within ±8 points of `cdf(t)`; 40 is a
  sample, so say so in the tooltip.
- No more than 40 threads are drawn, and one frame takes 8 ms or less on a 4× CPU throttle.

### 3 · कंपन: see the vibration (motion amplification, 3–4 days)

A real technique: RDI's Iris M camera sells for exactly this.

**What it looks like**
- On the inspected motor (the existing **Inspect motor**), press **Show the motion**. The motor's
  real vibration plays slowed down and enlarged about 400×. Its resting outline stays as a faint
  ghost, so you see how far it has moved. Ink hatching marks where the motion is largest.
- Each fault family moves differently, and each is the physics of that fault:

  | Fault (simulator id) | How it moves | Frequency |
  |---|---|---|
  | Outer race `or` | a sharp knock at the drive end each time a ball crosses the spall, the housing ringing and decaying | BPFO |
  | Inner race `ir` | the same knock, but its strength swells and fades once a turn as the spall rotates through the load zone | BPFI, modulated at 1× |
  | Lubrication `lub` | no single knock; a fine continuous shiver across the housing | broadband hatching |
  | Unbalance `unb` | the rotor's centre traces a circle and the whole motor sways with it | 1× |
  | Misalignment `aln` | the coupling rocks end to end, twice a turn | 2× axial |
  | Looseness `lsn` | the base lifts and drops on its bolts, with clatter | 1×, 2×, 3× harmonics |

- A ghost of the healthy motor (severity 0) runs beside it, for comparison.

**Who it is for:** the mistri. On a spectrum, a loose mount and a bearing fault can be confused. Their
motions cannot, and the motion shows where to put the spanner. It also makes the simulator's six
families tell apart at a glance: the same toggle sits on `/simulate`.

**Built on**
- the `MotorRig` parts (rotor, housing, fan, base) that already x-ray and explode in `engine.ts`
- `FAULTS` in `setup.ts`
- `defectFactors` and `familyTones` in `physics.ts`
- severity from `asOf(loom, index)`, so the motion grows as you scrub the replay

**What is new:** one procedural `motionOf(family, t, severity)` returning a small displacement per
part, applied in the frame loop only while the toggle is on. The ×400 gain and the slowing factor
are shown on screen ("Slowed 40×, enlarged 400×"), the same honesty as the bearing section's "slowed
40 times".

**Phone, offline, accessibility**
- Light quality on a phone: no ghost pass.
- Under reduced motion it is replaced by a still with arrows: one ink arrow per part, its length
  scaled to the amplitude.
- Without WebGL, the 2D bearing section on the case file shows the same motion.

**Acceptance:** for each family, the dominant frequency of the rendered displacement of its main part
(measured over 2 s in a test) matches the table, within 2%.

---

## Practical features

### 4 · Kit placement: "clip it here" (1.5–2 days)

**What it looks like**
- A **Where does the kit go?** button on the case file and on the Live Lab.
- **On Android:** **View in your space** opens Scene Viewer. The motor stands at real size on the
  table, with an ink target on the drive-end bearing housing, an arrow showing the sensor's direction
  (radial, into the housing), and a crossed-out mark on the fan cowl: "Not here, the fan hides the
  bearing."
- **Everywhere else**, including iPhone and desktop, the same guide shows in the existing 3D
  inspect view, with a short animation of the clip snapping on.
- **Phone-only kit** (`kit: 'phone'` in the setup): the guide shows where to rest the phone itself,
  flat on the housing with a rubber band, mic towards the bearing. Its microphone is the sensor, which
  the Live Lab already says.

**Who it is for:** the first installer. A sensor on the fan cowl makes every reading useless, and
first-time installers put it there. Judges get a phone-in-hand moment.

**Built on:** the motor and bearing names from the active shed, and the `de` point.

**What is new (honest gaps)**
- `<model-viewer>` is a new dependency, about 220 KB, loaded only by this button. The rules say no UI
  library; this is a viewer, not UI, so name it in the PR.
- The shipped `public/models/motor.glb` is Meshopt-compressed, and Android's Scene Viewer may not
  decode Meshopt. Serve an uncompressed AR copy, `/models/ar/motor-kit.glb`, built from
  `scripts/models-src/motor.glb` with the target and arrow meshes added. Keep it out of the service
  worker's shed set.
- iPhone AR needs a USDZ. Skip it: the iPhone gets the 3D guide.

**Acceptance**
- On an Android phone, Scene Viewer opens and the target sits on the housing.
- The landing and `/floor` budgets are unchanged.
- The guide's text is in हिं / मरा.

### 5 · From knock to hole: the physics, step by step (3 days)

**What it looks like:** a page, `/how`, linked from the case file's "Why that frequency". It scrolls
through eight steps, each drawn from the previous one's real output:
1. A ball strikes the spall: the existing bearing section, slowed 40×.
2. A stress wave rings the housing: a decaying ~3 kHz burst on the scope.
3. The accelerometer signal: one second of `synth('now')`, drawn as a raw waveform.
4. Band-pass 1–12 kHz: the hum disappears and the bursts remain.
5. Hilbert envelope: the bursts become a train of pulses.
6. Envelope spectrum: a peak rises at the fault frequency, with its harmonics.
7. Cursor match: the BPFO cursor from the bearing number on the motor's plate lands on the peak,
   "+7.3 dB over the healthy week".
8. The hole: that channel's distance crosses its threshold and the card punches.

Every number on the page comes from `src/lib/analyse/dsp.ts` running on that buffer in the browser.

**Who it is for:** technical judges ("how does it actually work?"), and the model card's readers.

**Built on**
- `envelopeSpectrum(x, start, n, sr, band)` in `src/lib/analyse/dsp.ts`, the real band-pass and
  Hilbert envelope used on uploaded recordings
- `synth.ts`
- `defectFactors` and `cursorFit` in `physics.ts`
- `BearingSection` and the card glyph

**A correction to the original idea:** the demo shed's own spectra come from the generative model
(`physics.ts envelopeSpectrum`), not from DSP on a waveform. This page shows the DSP path, which is
the same one `/analyse` runs on a recording, on a synthesised signal. Say so at the top in one line;
no step pretends the shed's cards were computed this way.

**Phone, offline, accessibility**
- Every step is static SVG with a text equivalent.
- Under reduced motion, each step's figure appears without being drawn.
- Each step has a **Hear this step** button: raw, filtered, then envelope.

**Acceptance:** the peak on step 6 lies within one bin of `defectFactors().BPFO × rpm/60`, from
`dsp.ts`'s output, not from a constant.

### 6 · Two screens: the phone drives the big screen (2 days)

**What it looks like:** in the office, or at the judging table, the laptop shows the shed. Scan the QR
code on the floor, which pairing already uses, and the phone becomes a remote:
- tilt it to orbit the camera
- tap a machine in the phone's list to fly the laptop to it
- press Listen to put the stethoscope (feature 1) on that machine
- press **Approve** on the phone: the laptop's DecisionDock flips to "Approved", the agents' gate
  opens and the log seals the entry

**Who it is for:** the realistic setup, with the owner on his phone and a screen on the shed wall or
with the technician. It is also the best moment at a judging table.

**Built on:** pairing (`src/lib/pair/pair.ts`), `/api/v1/devices`, the SSE stream at `/api/v1/stream`
and its polling fallback.

**What is new (honest gaps)**
- The channel today runs one way: phone to server to laptop, cards only. Control needs a small
  route, `POST /api/v1/devices/[id]/control`, and a `control` event on the stream. That is a backend
  change, not "a few messages on an existing channel".
- **The sealed log lives on the laptop** (localStorage, a SHA-256 chain). The phone's Approve must
  ask the laptop to call `decide('approved')`, so the laptop seals its own entry. The phone never
  writes a ledger entry, which keeps the chain on one device.
- Rate-limit control messages (tilt is at most 15 Hz) and drop stale ones.

**Offline:** on venue Wi-Fi, polling every 2 s keeps tap, fly and approve working; tilt degrades to
none and says so.

**Acceptance:** Approve on the phone gives a sealed log entry on the laptop within 3 s on the polling
fallback, and `test:ledger` passes.

---

## Polish (cheap; do these regardless)

### 7 · Command palette: Ctrl/⌘ + K (1 day)
- Jump to any machine ("Loom 03", "L03", "लूम 03"), any view from `NAV` (`src/lib/nav.ts`), any rule
  ("BRG-OR-01") or any setup ("chakki shed, inner race").
- The last line, "Ask NAADI: …", hands the text to Ask NAADI.
- Searches the English and the chosen language's text, so Devanagari works.
- On a phone it opens from the More sheet, not from a key.
- Accessibility: a `<dialog>` with focus trap, listbox semantics and `aria-activedescendant`.

### 8 · Page changes that keep their place (1 day)
- Next 16 supports View Transitions; read `node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`
  before starting.
- Clicking a machine's row grows it into the case file's header, and the status line and card chain
  keep their positions across the change.
- `prefers-reduced-motion` turns it off.

### 9 · A quiet sound layer, off by default (half a day)
- A paper punch when a card is punched.
- A relay click on Approve.
- The shed's hum dipping on the power-cut cards in the replay.
- A speaker toggle in the header, remembered on the device.
- It shares feature 1's `AudioContext`.

### 10 · The machine's passport (1 day)
- A printable A5 page per machine, `/machine/L03/passport` with print CSS:
  - nameplate, bearing number and BPFO
  - the 56-card record as a strip
  - the forecast and today's decision
  - repairs from the repair bench's records
  - the last ledger entry's seal, `#3f9a…`
  - a QR code back to the machine
- Printed and taped on the real machine, it is the physical object a judge takes away.
- It works offline and prints in हिं / मरा.

---

## Cut or deferred

- **City to bearing, one continuous camera move.** It is the most cinematic, and the riskiest to
  finish: matching a MapLibre frame to the shed's first frame is fiddly tuning. Ship a cheaper version
  instead:
  - on `/cluster`, a 2D technician route from `buildCluster()`'s sheds, drawn day by day
  - clicking a vermilion shed crossfades through its roof outline to `/floor` with the camera already
    at the Shed view
  This keeps the business-model story (one technician, many sheds) without the risk. Revisit after
  the demo.
- **Kept out entirely:** holographic HUDs, bloom and particles, a 3D globe, "AI brain" visuals, VR or
  AR glasses, and any value the model does not compute.

## Build order

| Time | Build | Why |
|---|---|---|
| 2–3 days | 0 (shed-first floor) → 1 (stethoscope) → 9 (sound layer, it shares the audio) → 7 and 10 | The strongest demo moment, and the product's name made literal, plus cheap polish that reads as "finished" |
| About a week | + 3 (motion) + 2 (week loom) | The mistri's feature and the owner's feature: both of NAADI's users get a signature tool |
| More time | + 4 (kit placement), 5 (knock to hole), 6 (two screens), 8 | Field practicality and judge credibility |

Each feature lands as its own commit, and before it does: typecheck, lint, build, `check:i18n`,
`check:touch`, `check:nowebgl` and `perf:budget`.
