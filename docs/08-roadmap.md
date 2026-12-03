# 08 · Roadmap

Status of every planned piece, kept current with the code.

## Built

| Area | What exists | Where |
|---|---|---|
| Model | seeded shed, bearing physics, envelope spectrum, Page–Hinkley, growth fit, Monte Carlo, rupees with scenarios, Bayes over rules | [`src/lib/model`](../src/lib/model) |
| Model checks | invariants, the numbers the docs quote, replay consistency and a small calibration study (`npm run test:model`) | [`scripts/check-model.ts`](../scripts/check-model.ts) |
| Replay as of any card | change point, growth fit, Monte Carlo, evidence and ranking recomputed from cards 1 to k only | [`replay.ts`](../src/lib/model/replay.ts) |
| Live Lab sessions | each learned normal and its time-stamped cards kept in IndexedDB; resume a session without learning again | [`sessions.ts`](../src/lib/lab/sessions.ts), [`SavedSessions`](../src/components/lab/SavedSessions.tsx) |
| Offline and storage | a service worker caches every page and its assets on first visit (network-first pages, cache-first assets, the narrator never cached); the owner's decision, what-ifs, language and a decision log persist in localStorage; the header reports the real state; installable via the web-app manifest; `scripts/check-offline.mjs` proves it | [`public/sw.js`](../public/sw.js), [`Offline.tsx`](../src/components/shell/Offline.tsx), [`store.ts`](../src/lib/store.ts) |
| Calibrated forecast | fit from the first card clear of the normal band, √3 on the fit's error for smoothing, ±15% prior, and a curvature term used only when significant (z > 2), all tuned by the study | [`forecast`](../src/lib/model/shed.ts), [docs/11](11-model-card.md) |
| Landing page | a fortnight in one scroll: Loom 03's punched-card record (a row per six hours, eight channels, the degradation trace on a log scale) is pinned on the left, opens fully punched and replays from card 1; nine chapters (the card, normal, the change caught, the spectrum, the forecast, the causes, the rupees, the agents, the owner) are computed as of the row being read; doors, QR code to the Lab | [`/`](../src/components/home/Overview.tsx), [`RecordColumn`](../src/components/home/RecordColumn.tsx) |
| Setups | a bar under the header picks the kind of shed (powerloom shed, flour mill or pump house, each with its own machines, hero, bearing, motor speed, costs, voice note and camera views), the order book (slack, normal, rush) and what is listening (clip-on kit or phone only, which loses the current and temperature channels and hears the bearing through the air), the hero's fault (or a healthy fortnight where NAADI says nothing, with quiet versions of the landing, the floor's decision, the case file and the agents) (six, each with its channel order, spectral family, evidence, part and price), wear (slow to speeding up), power (scheduled, reliable, unscheduled cuts), floor noise and seed; every page rebuilds from it; the setup is kept in the address bar and on the device; every fault is checked to diagnose as itself | [`setup.ts`](../src/lib/model/setup.ts), [`Setup.tsx`](../src/components/shell/Setup.tsx), [docs/13](13-setups.md) |
| Your data | the whole pipeline on real samples: one recording cut into cards or a run-to-failure set (a card per file, timed from the names); WAV read at its own rate, numeric text by column; normal from the healthy cards, change point, forecast to a replace-at level, envelope and plain spectra, ranked causes, replay to any card, JSON report; `test:analyse` | [`/analyse`](../src/components/analyse/Analyse.tsx), [`src/lib/analyse`](../src/lib/analyse), [docs/14](14-your-data.md) |
| Sounds and drawings per fault | *Hear it* synthesises each fault family; the case file draws the inner-race spall turning with the shaft, a dry bearing, an unbalanced rotor, a misaligned coupling and a loose mount | [`synth.ts`](../src/lib/audio/synth.ts), [`FaultSketch`](../src/components/case/FaultSketch.tsx), [`BearingSection`](../src/components/case/BearingSection.tsx) |
| Model card per setup | with a setup chosen, the study runs under its wear, noise, kit and rupees; a switch returns to the generic study | [`study.ts`](../src/lib/model/study.ts), [docs/13](13-setups.md) |
| Shed floor | card record (9 × 56 + 48 ahead), 3D twin, chains, floor paint, camera presets, replay scrub with a data track, readout, decision panel | [`/floor`](../src/app/floor/page.tsx) |
| Shed first (desktop) | from 1100 px the 3D shed is the floor's first screen and the card record a drawer over its lower edge: a one-line summary handle, closed / half / full by drag, click, Enter or Space, the arrow keys, R anywhere, Esc to close; kept on the device; phones keep the record above the shed | [`RecordDrawer`](../src/components/floor/RecordDrawer.tsx), [docs/23](23-feature-plan.md) |
| नाडी परीक्षा, the stethoscope | every machine heard from its place in the shed, the listener at the camera; rest on a machine to hear it alone; on the hero's drive-end bearing, knocks at the bearing's own rate, as loud as the model's severity at the replayed card; demodulate, slow ×20 with the pitch kept; NAADI's alarm and the worker's note marked on the replay; trace and caption without sound, keyboard and touch paths, one AudioContext made by the press | [`Stethoscope`](../src/components/twin/Stethoscope.tsx), [`shed-sound.ts`](../src/lib/audio/shed-sound.ts), [docs/24](24-stethoscope.md) |
| A quiet sound layer | off by default (no AudioContext until it is switched on): a paper punch per card in the replay and the Live Lab (at most one per 120 ms), a relay click on Approve and a lower one on Undo, a motor running down at a power-cut card; one switch in the header and the phone's More sheet, kept on the device; made in code, 1.1 KB compressed, loaded only when on | [`cues.ts`](../src/lib/audio/cues.ts), [`Sound.tsx`](../src/components/shell/Sound.tsx), [docs/25](25-palette-sound-passport.md) |
| Command palette | Ctrl/⌘ + K, / or the Search button (and the phone's More sheet): every machine in every kind of shed (switching the setup), the workers' notes, every view, rule and repair step, and actions (replay, case file, listen, passport, go to the decision; it never approves); one search across English, हिंदी and मराठी ("खट", "चक्की", "BPFO"), prefix > word start > substring, no library; recent items; a native dialog, keyboard only, focus returned; loaded on first open | [`Palette`](../src/components/shell/Palette.tsx), [`search.ts`](../src/lib/search.ts), [docs/25](25-palette-sound-passport.md) |
| Machine passport | `/machine/<id>/passport`: one printable A5 page per machine (nameplate, motor and bearings, the fortnight's cards in miniature, now and the forecast, repairs sealed on this device, the decision log's last seal and its check, a QR code to the case file with the setup), in the owner's language, marked as demo data; one page in English and Hindi, checked | [`Passport`](../src/components/passport/Passport.tsx), [docs/25](25-palette-sound-passport.md) |
| कंपन, the vibration | on an inspected motor, its vibration slowed ×40 and enlarged ×400 over an ink ghost at rest, each fault moving as its physics says (outer-race knock at BPFO, inner-race knock swelling once a turn, 1× orbit, 2× axial rock, rattle with harmonics, a shiver for dry grease), as large as the model's severity at the replayed card; a label says where to look; the simulator shows the injected fault's movement; a still diagram with arrows under reduced motion | [`motion.ts`](../src/lib/twin/motion.ts), [`MotionSketch`](../src/components/twin/MotionSketch.tsx), [docs/26](26-kampan.md) |
| The week loom | the next twelve days as cloth (dense shifts, the loose Sunday, the scheduled cut as a gap) with forty of the forecast's 2,000 futures as ink threads that knot where they break down; a punched repair card to drag or move by keyboard, snapping to the priced windows; risk, expected cost and output lost from `expectedCostAt`, equal to the decision panel's numbers at its windows; on the case file and under the floor's decision; Approve still books the agents' window | [`WeekLoom`](../src/components/decide/WeekLoom.tsx), [`calendar.ts`](../src/lib/model/calendar.ts), [docs/27](27-week-loom.md) |
| Where the kit goes | `/kit`: an ink diagram (the kit on the drive-end housing, an arrow into the bearing, a cross on the fan cowl), the motor at real size in AR on Android (Scene Viewer, an uncompressed copy with the marks built in Blender, loaded only by the AR viewer), and the same marks on the 3D shed's inspected motor with the kit dropping into place; a phone-only setup shows where to rest the phone | [`KitGuide`](../src/components/kit/KitGuide.tsx), [`naadi_kit_ar.py`](../scripts/blender/naadi_kit_ar.py), [docs/28](28-kit-placement.md) |
| From a knock to a hole | `/how`: eight steps from a ball striking the spall to a punched card, each signal step computed live by NAADI's own processing (`envelopeSteps`, the code Your data runs) on a signal synthesised for this shed; the peak found at BPFO; three steps to hear; the model's own card at the end; it says plainly that the shed's spectra come from the model | [`KnockToHole`](../src/components/how/KnockToHole.tsx), [docs/29](29-knock-to-hole.md) |
| Two screens | the paired phone drives the laptop's shed (show a machine, camera views, the stethoscope) and can approve or undo the repair over a control channel on the device API (pairing key, 30 commands per 10 s, OpenAPI 1.1); the laptop seals the decision into its own log naming the phone; stream with a polling fallback, memory or Upstash | [`RemoteHandler`](../src/components/remote/RemoteHandler.tsx), [`PhoneRemote`](../src/components/remote/PhoneRemote.tsx), [docs/30](30-two-screens.md) |
| 3D inspection | x-ray motor, bearing with orbiting balls and a flashing spall, exploded motor with labels | [`engine.ts`](../src/lib/twin/engine.ts) |
| Case files | Loom 03's full physics case; honest records for the other eight machines | [`/machine/[id]`](../src/app/machine/[id]/page.tsx) |
| Replay in the case file | a sticky replay bar: the spectrum grows out of the floor, the spall grows, the chain blanks ahead, the forecast is the one made that day with what happened next drawn faint, the causes rank as they did then; costs stay priced at card 56 | [`CaseFile`](../src/components/case/CaseFile.tsx) |
| Agent console | seven distinct 3D agents joined by the roster's handoffs; a punched card travels each handoff, the acting agent rises, a printed tape types each call with what it read and returned on the run's clock; the owner's gate with Approve; what-ifs, plan-change banner, outbox, owner note | [`/agents`](../src/components/agents/AgentConsole.tsx), [`agents3d/engine.ts`](../src/lib/agents3d/engine.ts) |
| Filled views | *Every machine, now* tiles under the floor's shed; the Live Lab explains its three steps, its score and its eight hole positions before a sensor starts | [`MachineGrid`](../src/components/floor/MachineGrid.tsx), [`LiveLab`](../src/components/lab/LiveLab.tsx) |
| Live Lab | microphone or synthesised fan as a live sensor; 21 features, Ledoit–Wolf, Mahalanobis, own-normal threshold, cards every 2 s, waterfall, *what changed*; motion sensor on phones | [`/lab`](../src/components/lab/LiveLab.tsx), [docs/10](10-live-lab.md) |
| Lab → shed | the Lab session becomes a tenth machine: a fan on the floor with its own live chain, floor paint and readout, a row under the card record (1 card = 2 s), a Live chip with Stop in the header | [`LiveBand`](../src/components/floor/LiveBand.tsx), [`engine.ts`](../src/lib/twin/engine.ts) |
| Model card | a simulation study run in the browser: warning time, P10–P90 calibration, false alarms, rupees under the repair policy, with switches for accelerating wear, the prior and the first version's forecast | [`/model`](../src/components/model/ModelCard.tsx), [docs/11](11-model-card.md) |
| Narrator | Claude phrases the owner's note from server-computed facts; a checker refuses any number not in the facts; template when there is no key | [`/api/narrate`](../src/app/api/narrate/route.ts), [docs/12](12-narrator.md) |
| Rulebook | ten fault rules with signature spectra, sounds, punched channels, evidence weights, actions and sources | [`/rulebook`](../src/components/rulebook/Rulebook.tsx) |
| Sound | healthy, now, demodulated bearing sounds; a sound for every rule | [`synth.ts`](../src/lib/audio/synth.ts), [`rulebook.ts`](../src/lib/rulebook.ts) |
| Owner decision | approve, not now, undo; drafts held until approval, everywhere the decision appears | [`DecisionActions`](../src/components/decide/DecisionActions.tsx) |
| Paired phone and device API | pair a phone by QR; it sends its cards (holes, distance, state; never audio) to `/api/v1/ingest` with a hashed key; the floor follows over Server-Sent Events or polling; memory or Upstash storage; `/api/health`; OpenAPI; a simulator | [docs/18](18-devices-and-api.md), [`pair.ts`](../src/lib/pair/pair.ts), [`server/`](../src/lib/server) |
| Envelope waterfall | every card's envelope spectrum stacked in 3D on the case file, following the replay, with fault cursors, hover and a flat fallback | [`Waterfall.tsx`](../src/components/case/Waterfall.tsx), [`waterfall.ts`](../src/lib/case/waterfall.ts) |
| Watch it run | the app drives itself through floor, case file, agents and cluster with a cursor and captions; any input takes over; never approves | [`Tour.tsx`](../src/components/tour/Tour.tsx) |
| Sealed decision log | SHA-256 chain over every decision, verified on view, downloadable; `test:ledger` | [`ledger.ts`](../src/lib/ledger.ts), [`check-ledger.ts`](../scripts/check-ledger.ts) |
| CI | GitHub Actions on every push: types, lint, model, data, ledger, build | [`ci.yml`](../.github/workflows/ci.yml) |
| The repair, step by step | `/repair`: the hero motor as separate parts on a 3D bench, a pose per step tweened from the last; procedures for bearing jobs (outer race, inner race, starved grease) and drive jobs (unbalance, misalignment, looseness); tools, time against the window, safety and reasons; *Read aloud*; the inspection finding; a sealed repair record; each cause's prior updated from this device's records (shown, not applied) | [`RepairBench`](../src/components/repair/RepairBench.tsx), [`bench.ts`](../src/lib/repair/bench.ts), [`procedures.ts`](../src/lib/repair/procedures.ts), [docs/19](19-guided-repair-brief.md) |
| Cluster map | 24 sheds of the chosen kind around its town, each a full NAADI run, on an OpenFreeMap map restyled to paper and ink, beside the technician's week ranked by state and rupees; *Open this shed* loads its setup; an offline drawing without signal | [`/cluster`](../src/components/cluster/Cluster.tsx), [`cluster.ts`](../src/lib/cluster.ts) |
| Blender models | the machines' static bodies, bevelled, with ambient occlusion baked in Cycles; loaded after first paint, procedural fallback | [`naadi_machines.py`](../scripts/blender/naadi_machines.py), [docs/05](05-digital-twin.md#models-from-blender) |
| Frame rate | a readout on the shed, light tier for phones, automatic step-down, merged static meshes; measured on a PC, not yet on a phone | [docs/05](05-digital-twin.md#frame-rate-and-quality-tiers) |
| Languages | English, हिंदी, मराठी (machine-drafted) | [`i18n.ts`](../src/lib/i18n.ts) |

## Next

| Piece | What it adds |
|---|---|
| **The pilot plan** | the order of work toward a 90-day pilot in one shed is in [docs/15](15-from-prototype-to-pilot.md): public sets scored, regime normals and per-card speed, the sensor kit and firmware, a server and WhatsApp alerts, the repair log |
| **Public data on the model card** | the sets can now be read on `/analyse`; still to do: NASA IMS warning time and calibration, CWRU BPFO/BPFI confusion, MIMII AUC for the Live Lab's score; the rows are on `/model`, marked pending |
| **Earlier bends** | the curvature term is built but catches acceleration late (two thirds of accelerating failures still land before P10); next, a recent-window slope or a change point on the growth rate itself ([docs/11](11-model-card.md)) |
| **Setups: a machine shop** | lathes, a drill press and a compressor; needs their 3D models first |
| **Native review** | Hindi and Marathi strings, and the narrator's phrasing, checked by native speakers |
| **Narrator, live** | the route is built and checked without a key; a live run with a key, and the note on the floor's decision panel |

## Later

| Piece | Notes |
|---|---|
| Sync when signal returns | saved Live Lab sessions and the decision log sent to a shared store (the technician and dealer views) when the device is back online |
| ESP32 firmware | the same feature definitions on the edge, posting cards to `/api/v1/ingest` (the protocol and a simulator exist, [docs/18](18-devices-and-api.md)) |
| Technician week, routed | the ranking and the map are built on synthetic sheds (`/cluster`); still to do: real sheds from the shared store, and a route through the week's visits |
| Dealer demand | parts × weeks heat map from summed failure probabilities |
| Shared store | Supabase for technician and dealer views |
| Repair log, applied | repair records are kept, sealed and turned into updated priors on `/repair`; still to do: feed those priors into the diagnosis, per shed, and share them across a cluster |

```mermaid
gantt
  title NAADI build plan
  dateFormat  YYYY-MM-DD
  axisFormat  %d %b
  section Built
  Design direction and preview          :done, d1, 2026-11-17, 1d
  App, model, floor, case files         :done, d2, 2026-11-17, 1d
  Live Lab, agents, overview, rulebook  :done, d3, 2026-11-17, 1d
  Replay, Lab to shed, model card, narrator :done, d4, 2026-11-17, 1d
  section Next
  Public data on the model card         :active, n1, 2026-11-18, 3d
  Earlier bends in the forecast         :n2, 2026-11-19, 2d
  Native review, narrator live          :n3, 2026-11-20, 2d
  section Later
  Live-card storage and ESP32 firmware  :l1, 2026-11-22, 5d
  Technician and dealer views           :l2, 2026-11-25, 5d
```
