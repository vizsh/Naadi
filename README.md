<p align="center">
  <img src="docs/assets/banner.svg" alt="NAADI: machine pulse intelligence for small factories. A punched-card chain darkens from slate to amber to vermilion as a loom's bearing wears." width="100%">
</p>

<h3 align="center">नाडी · NAADI — machine pulse intelligence for small factories</h3>

<p align="center">
  A ₹1,500 clip-on kit, or just a phone, listens to a loom, a flour mill or a pump.<br>
  NAADI learns each machine's normal, names the fault from physics, says how many days are left,<br>
  prices every repair window in rupees, and waits for the owner to approve.
</p>

<p align="center">
  <a href="https://naadi-iota.vercel.app"><b>▶ Open the live prototype</b></a> &nbsp;·&nbsp;
  <a href="https://naadi-iota.vercel.app/?demo=1"><b>🎬 Watch it run itself (4 min, narrated)</b></a> &nbsp;·&nbsp;
  <a href="https://naadi-iota.vercel.app/scenarios"><b>🎭 Three days it saves (3 min each)</b></a> &nbsp;·&nbsp;
  <a href="https://naadi-iota.vercel.app/lab"><b>📱 Try it on your phone</b></a>
</p>

<p align="center">
  <a href="https://drive.google.com/drive/folders/1rhABBWF0JCuzXjSJTn6gYBAhVXJYMFjN?usp=sharing"><b>📁 Story film (2 min 30 s) and project report (PDF), on Google Drive</b></a>
</p>

<p align="center">
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-17191C?style=flat-square&logo=nextdotjs&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-17191C?style=flat-square&logo=react&logoColor=white">
  <img alt="three.js" src="https://img.shields.io/badge/three.js-r187-17191C?style=flat-square&logo=threedotjs&logoColor=white">
  <img alt="Works offline" src="https://img.shields.io/badge/works-offline-1F8A55?style=flat-square">
  <img alt="English, Hindi, Marathi" src="https://img.shields.io/badge/EN%20·%20हिं%20·%20मरा-17191C?style=flat-square">
  <img alt="Data: synthetic demo" src="https://img.shields.io/badge/data-synthetic%20demo-C8372A?style=flat-square">
</p>

<p align="center">
  <a href="public/film/naadi-45s.mp4"><img src="docs/assets/film-45s.webp" alt="The same shed on one clock, twice. Left, without NAADI: nobody hears the new knock, Loom 03 shakes and seizes, and the shed stops for 16 hours, ₹21,308. Right, with NAADI: the hole is punched, the owner approves on the phone, and the bearing is changed in Thursday's power cut, ₹1,280." width="100%"></a>
  <br><sub><b>The same fortnight, two endings</b>, recorded from the running app (<a href="https://naadi-iota.vercel.app/film"><code>/film</code></a>, <a href="public/film/naadi-45s.mp4">MP4</a>). Every number is the model's; the breakdown scene is staged.</sub>
</p>

<table>
  <tr>
    <th width="50%">The same fortnight without NAADI</th>
    <th width="50%">With NAADI</th>
  </tr>
  <tr>
    <td>Loom 03's bearing fails on an ordinary working day: an emergency part, idle weavers, a missed delivery. <b>About ₹21,300.</b></td>
    <td>The wear is caught <b>about 18 days ahead</b> and the repair lands in Thursday's power cut, approved by the owner. <b>About ₹1,280.</b></td>
  </tr>
</table>
<p align="center"><sub>Synthetic demo shed. Every rupee and day is computed live by the model in <a href="src/lib/model"><code>src/lib/model</code></a>; none is typed in.</sub></p>

---

## The problem

Small factories run second-hand machines with no maintenance team. The owner judges health by sound and feel, machines run until they break, and then the whole shed waits for a mechanic and a part from town. There is no labelled fault data, the signal on the floor is patchy, and the decision to stop production must stay with the owner.

| 41–51% | ~16% | ~10% |
|:---:|:---:|:---:|
| of electric-motor failures start in a bearing | of early bearing failures come from how the last one was fitted | of the MSME workforce has formal vocational training |

## How it works

<p align="center"><img src="docs/assets/pipeline.svg" alt="From a signal to a decision: signal, features, regime, tail probability, holes, degradation, change point, time to failure, cause and rupees, owner decides." width="100%"></p>

1. **Listen.** Vibration, sound, current and temperature, from the kit or a phone. A worker's voice note counts as evidence.
2. **Learn normal.** No fault labels. Each machine learns its own healthy band and punches a card every six hours; a hole marks a channel that left normal.
3. **Explain with physics.** The bearing number on the motor plate gives the fault frequencies. Causes are ranked by Bayes over a cited rulebook.
4. **Decide in rupees.** A change point, a growth fit and 2,000 Monte Carlo runs give the days left. Every repair window is priced, and scheduled power cuts become free repair time. Agents draft the orders; **nothing leaves the shed until the owner approves.**

## The twin, taken apart

<p align="center">
  <img src="docs/assets/twin.webp" alt="The NAADI digital twin running: the shed in 3D, the camera moving down the loom aisle, Loom 03's motor turning x-ray to show its drive-end bearing, then the motor taken apart into labelled parts." width="100%">
  <br><sub><b>The digital twin of a powerloom shed.</b> Every machine hangs its last three days as a punched-card chain. Loom 03's has darkened: its drive-end bearing is wearing, and the decision is already priced.</sub>
</p>

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/floor-inspect.png" alt="Inspect mode: the motor housing turns x-ray, the drive-end 6205 bearing shows its balls, and the motor is exploded into labelled parts."><br><sub><b>X-ray and explode.</b> The motor opens up; the 6205 bearing's balls orbit and the spall flashes on every pass.</sub></td>
    <td width="50%"><img src="docs/assets/screens/feat-kampan-en-1440.png" alt="The vibration view: the motor's movement slowed and enlarged, with the healthy position as a ghost outline."><br><sub><b>See the vibration.</b> The motor's movement slowed and enlarged ×400, each fault moving the way its physics says.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/assets/screens/waterfall.png" alt="The envelope waterfall: a fortnight of envelope spectra stacked in ink, with peaks rising at BPFO and its harmonics."><br><sub><b>A fortnight of spectra.</b> The bearing's fault frequency rises out of the noise, card by card.</sub></td>
    <td width="50%"><img src="docs/assets/screens/repair-bench.png" alt="The repair bench: the motor's rotor drawn out onto a cloth, with the parts laid out in the order they came off."><br><sub><b>The repair, step by step.</b> A 3D teardown for the mechanic, timed against the repair window.</sub></td>
  </tr>
</table>

## The decision, and who makes it

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screens/agents-gate.png" alt="Seven agents in 3D joined by handoff cords, with the owner's phone behind a shut gate, and the printed tape of every call."><br><sub><b>Agents at the owner's gate.</b> Seven agents prepare the dealer's order and the technician's slot. Nothing is sent until the owner approves.</sub></td>
    <td width="50%"><img src="docs/assets/screens/feat-loom-en-1440.png" alt="The week loom: the next twelve days woven as cloth, with forecast futures as ink threads and a repair card placed in the power-cut gap."><br><sub><b>The week loom.</b> Forty possible futures run through the coming week; drag the repair into Thursday's power cut and watch the risk and the rupees change.</sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="docs/assets/screens/feat-remote-screen-en-1440.png" alt="The laptop's agents page: the outbox with the dealer's WhatsApp ready to send, and the decision log with an approval asked from the paired phone and sealed on the laptop, with a note: Approved from Paired phone."><br><sub><b>Approve from the phone.</b> The owner taps Approve on the paired phone; the laptop seals it into its own tamper-evident decision log, naming the phone that asked.</sub></td>
  </tr>
</table>

## How far to trust it

<p align="center">
  <img src="docs/assets/screens/model.png" alt="The model card: detection rate, median warning time, calibration of the P10–P90 range and false alarms, with histograms." width="85%">
  <br><sub><b>The model card.</b> 240 simulated bearings run to failure in your browser: <b>100% detected</b>, <b>17.8 days</b> median warning, <b>88%</b> of failures inside the P10–P90 range, <b>0</b> false alarms, and a switch that shows where it breaks.</sub>
</p>

---

## Try it

| Open | What to do |
|---|---|
| [Film and report](https://drive.google.com/drive/folders/1rhABBWF0JCuzXjSJTn6gYBAhVXJYMFjN?usp=sharing) | Google Drive folder: the 2 min 30 s story film and the full project report (PDF). No sign-in needed. |
| [`/film`](https://naadi-iota.vercel.app/film) | 45 seconds: the same fortnight side by side, without NAADI and with it. [`?scene=kit`](https://naadi-iota.vercel.app/film?scene=kit) shows how the kit reaches the owner's phone. |
| [`/scenarios`](https://naadi-iota.vercel.app/scenarios) | **Three days it saves.** A rush order on a powerloom, a flour mill with only a phone, a pump that must stop today. The app plays each one itself, narrated and captioned, with a rail showing every calculation, and ends on what was averted in rupees and hours. |
| [`/?demo=1`](https://naadi-iota.vercel.app/?demo=1) | Sit back: the app drives itself for four minutes, narrated, and ends on the same fortnight with and without NAADI. |
| [`/floor`](https://naadi-iota.vercel.app/floor) | **Replay the fortnight**, double-click a loom, press **Explode**. Switch to हिं or मरा. |
| [`/machine/L03`](https://naadi-iota.vercel.app/machine/L03) | Drag the replay back to card 25 and forward again; press **Now, demodulated** to hear the knock. |
| [`/how`](https://naadi-iota.vercel.app/how) | Follow one knock from the bearing to a hole in the card, in eight steps you can hear. |
| [`/lab`](https://naadi-iota.vercel.app/lab) | Hold your phone to a running fan, **Learn normal**, then touch the fan. |
| [`/simulate`](https://naadi-iota.vercel.app/simulate) | Inject a fault, drag its severity, and watch and hear NAADI catch it. Then **Ignore NAADI** or **Approve the repair** and live with the next fortnight. |
| [`/identify`](https://naadi-iota.vercel.app/identify) | **Name that sound.** Hold a phone to a running machine for five seconds, or play a rulebook sound, and see the closest fault with a % match. It's a similarity, not a diagnosis. |
| [`/agents`](https://naadi-iota.vercel.app/agents) | **Run the agents**, then switch off the power cut and watch the plan move. |
| [`/mine`](https://naadi-iota.vercel.app/mine) | **Your machine.** Register a fan, motor or pump. Record it running normally three times, then check in whenever you like: every check-in is a card from the full pipeline, kept on the server and mirrored on your phone. |
| [`/break`](https://naadi-iota.vercel.app/break) | **Break it yourself.** Tape a ₹1 coin to a blade, back off a bolt, shim the motor or add grit to the bearing, press **Hear it**, and watch the card punch and the cause get named. |
| [`/audience`](https://naadi-iota.vercel.app/audience) | **Audience mode.** Put it on a projector. The room scans the QR code and votes **Approve** or **Ignore** on their phones, and the vote picks which fortnight plays. |

The scenarios, their transparency rail and the sums behind the ending are in [docs/36](docs/36-scenarios.md). The backend for your own machine, and its safeguards, are in [docs/34](docs/34-your-machine-break-it-audience.md). The live print, the spectrum comparison, the punched cards and day and night on the floor are in [docs/35](docs/35-seeing-and-touching.md).

<details>
<summary><b>Every route, and running it locally</b></summary>

```bash
npm install
npm run dev        # http://localhost:3000
```

| Route | What to try |
|---|---|
| [`/`](src/components/landing/Landing.tsx) | The landing page: fly into the shed, then the problem, how it works, **Step inside** (six screens from the app, pinned with what to look at), **The same fortnight, twice** (both endings on one clock, with the sums) and **See it at work** (the scenarios). |
| [`/?demo=1`](src/components/tour/Tour.tsx) | The narrated walkthrough driving the real app, chapter by chapter. `&loop=1` plays it on a loop for a kiosk. Any key or click takes over. |
| [`/scenarios`](src/components/scenario/Scenarios.tsx) | Three scenarios the app plays itself. `?scenario=rush`, `phone`, `stop` or `all` on any page starts one. <kbd>Esc</kbd> stops, <kbd>Space</kbd> pauses, <kbd>←</kbd> <kbd>→</kbd> jump; your own setup and log come back afterwards. |
| [`/floor`](src/app/floor/page.tsx) | The shed floor: replay, inspect, explode, listen, switch language, **Pair a phone** so its cards arrive live over the server and it can drive this screen. |
| [`/machine/L03`](src/components/case/CaseFile.tsx) | The case file: spectrum, bearing section, forecast, causes, the week loom and the 3D waterfall, all replayable. Drag **Shaft speed** off 1,437 rpm and watch the cursors miss the peaks. |
| `/machine/P02`, `/machine/C01`, … | Every machine has an honest record from the same engine. |
| `/machine/L03/passport` | The machine's one-page passport, printable, with a QR code back to its record. |
| [`/how`](src/components/how/KnockToHole.tsx) | From a knock to a hole: the signal processing, step by step, on a synthesised signal. |
| [`/kit`](src/app/(app)/kit/page.tsx) | Where the kit goes on the motor, with an AR view on Android. |
| [`/agents`](src/components/agents/AgentConsole.tsx) | The agent run with what-ifs; with a key set, **Phrase with Claude** writes the owner's note in Hindi or Marathi, numbers checked. |
| [`/lab`](src/components/lab/LiveLab.tsx) | The phone as a sensor; **Put it on the shed floor** to make it the tenth machine. Sessions are saved on the device. |
| [`/analyse`](src/components/analyse/Analyse.tsx) | Your data: run the whole pipeline on a real recording or a run-to-failure set. Nothing is uploaded. |
| [`/model`](src/components/model/ModelCard.tsx) | The simulation study; switch on **Wear accelerates** to see where it breaks. |
| [`/cluster`](src/components/cluster/Cluster.tsx) | Twenty-four synthetic sheds on a map and the technician's week. |
| [`/repair`](src/components/repair/RepairBench.tsx) | The guided teardown; closing the job seals the record. |
| [`/rulebook`](src/components/rulebook/Rulebook.tsx) | Ten fault signatures you can see and hear. |

Press <kbd>Ctrl</kbd>+<kbd>K</kbd> anywhere for the command palette, and **What am I looking at?** (bottom left) for notes on the page you are on. Left alone for 8 s, the landing page plays the 45-second film by itself.

**Choose the shed and the fortnight.** The setup bar picks the kind of shed, the fault, the wear, the power pattern, the floor and the sensor kit; the address bar keeps it, so `/machine/L03?fault=unb&wear=fast` is a link anyone can open. See [docs/13](docs/13-setups.md).

**Offline.** Open any page once online and it keeps working without signal, including the owner's approval and the decision log.

**Optional narrator.** Set `ANTHROPIC_API_KEY` in `.env.local` to let Claude phrase the owner's note; without it, the app uses a template and says so. See [docs/12](docs/12-narrator.md).
</details>

<details>
<summary><b>The maths</b></summary>

$$\text{BPFO} = \frac{n}{2}\,f_r\left(1 - \frac{d}{D}\cos\varphi\right) \qquad \text{6205: } n = 9,\ d/D = 0.203 \ \Rightarrow\ 3.585\,f_r = 85.8\ \text{Hz at 1,437 rpm}$$

$$d(t) = d_0\,e^{\,b\,(t - t_0)}, \qquad T_{\text{fail}} = \frac{\ln(1/d_{\text{now}})}{b}, \quad b \sim \text{LogNormal}\big(\ln \hat b,\ \sigma_b\big), \quad \sigma_b = \sqrt{\big(\sqrt3\,\text{se}/\hat b\big)^2 + 0.15^2}$$

$$\mathbb{E}[C(t)] = F(t)\,C_{\text{breakdown}} + \big(1 - F(t)\big)\big(C_{\text{planned}} + \text{lost output}(t)\big)$$

$$P(h \mid e) \propto P(h)\prod_i \mathrm{LR}_i(h) \qquad \text{(outer-race defect: 86.5\% → 88.6\% with the weaver's note)}$$

Every number on screen is computed live from these, in the browser, by [`src/lib/model`](src/lib/model). Agents never do arithmetic: they call deterministic tools and write drafts. Full derivations: [docs/03](docs/03-signal-to-decision.md).
</details>

<details>
<summary><b>Architecture and stack</b></summary>

<p align="center"><img src="docs/assets/architecture.svg" alt="Architecture: sensors on the shed floor, maths and views in the browser (offline), routes and the agent run on Vercel, with an owner approval gate in front of every outward action." width="100%"></p>

| Layer | Choice | Why |
|---|---|---|
| App | **Next.js 16**, **React 19**, TypeScript strict | Vercel-native; static pages for every machine |
| 3D twin | **three.js**, an imperative engine in [`src/lib/twin/engine.ts`](src/lib/twin/engine.ts) | Frame-level control of instancing, x-ray materials and disposal |
| 3D models | **Blender**, scripted headless, occlusion baked in Cycles | Believable machines at no runtime cost, reproducible from code |
| Map | **MapLibre GL** with **OpenFreeMap** tiles | Open source, no key |
| Device API | `/api/v1`: pairing with hashed keys, rate-limited ingest, a control channel from the phone, Server-Sent Events with a polling fallback, **Upstash Redis** ([docs/18](docs/18-devices-and-api.md), [`openapi.json`](public/openapi.json)) | A second device on the floor, live |
| AI layer | **Lyzr** agents and **Claude** behind one number check, with saved texts and templates as fallbacks ([docs/21](docs/21-lyzr-integration-plan.md)) | Language models phrase and translate; they never compute a number |
| Ledger | SHA-256 hash chain over the owner's decisions ([`ledger.ts`](src/lib/ledger.ts)) | Approvals cannot be edited unnoticed, even offline |
| CI | GitHub Actions: types, lint, model, data and ledger checks, build | Every push is checked |
| Type and motion | Anek Latin + Anek Devanagari, Martian Mono; **motion** | One family for English, Hindi and Marathi |

The look comes from the shed itself: **naksha point paper** and **jacquard punched-card chains**. Colour appears only where a machine must be watched or acted on. See [DESIGN.md](DESIGN.md).
</details>

<details>
<summary><b>Documentation</b></summary>

| Doc | What it covers |
|---|---|
| [01 · Problem and users](docs/01-problem-and-users.md) | The brief, who lives with it, field questions mapped to features |
| [02 · Architecture](docs/02-architecture.md) | System, data flow, state, routes, performance |
| [03 · From signal to decision](docs/03-signal-to-decision.md) | Every equation, from features to rupees |
| [04 · Agents](docs/04-agents.md) | The roster, tools and the owner's gate |
| [05 · The digital twin](docs/05-digital-twin.md) | Scene, card chains, inspection, exploded motor |
| [06 · Design system](docs/06-design-system.md) | The naksha world: tokens, rules, components |
| [07 · Data and validation](docs/07-data-and-validation.md) | How the demo data is generated, public datasets still to run |
| [08 · Roadmap](docs/08-roadmap.md) | Built, next, later |
| [09 · Demo script](docs/09-demo-script.md) | Four minutes, beat by beat |
| [10 · Live Lab](docs/10-live-lab.md) | The phone as a sensor |
| [11 · Model card](docs/11-model-card.md) | Calibration, warning time, false alarms, where it breaks |
| [12 · Narrator](docs/12-narrator.md) | Claude phrases computed facts; a checker refuses any new number |
| [13 · Setups](docs/13-setups.md) | Three sheds, six faults, wear, power and floor choices |
| [14 · Your data](docs/14-your-data.md) | The pipeline on a real recording |
| [15 · From prototype to pilot](docs/15-from-prototype-to-pilot.md) | A 90-day pilot plan with targets |
| [18 · Devices and the API](docs/18-devices-and-api.md) | Pairing a phone, the control channel, limits, storage |
| [19 · The repair, step by step](docs/19-guided-repair-brief.md) | The guided teardown |
| [20 · The prototype that presents itself](docs/20-self-selling-film-brief.md) | The film and its before-and-after ending |
| [23 · Feature plan](docs/23-feature-plan.md) | The stethoscope, palette, passport, vibration, week loom, kit, knock to hole, two screens |
| [30 · Two screens](docs/30-two-screens.md) | The phone drives the laptop; approvals sealed on the laptop |
| [31 · A prototype that sells itself](docs/31-sells-itself.md) | Ideas so a judge understands NAADI with no one presenting |
| [Ideation](docs/IDEATION.md) | The research that started the project |
</details>

## Honesty notes

- **All readings, names and prices are synthetic demo data**, labelled as such in the UI. The physics and maths that turn them into decisions are real and run live.
- The forecast is calibrated on **simulated** run-to-failure bearings; it has not yet been scored on public recordings (NASA IMS, CWRU, MIMII). The model card shows where it is weak.
- Hindi and Marathi text is machine-drafted and needs a native speaker's review.
- No field pilots, customers or measured results exist yet. Nothing in this repository claims otherwise.

<details>
<summary>All honesty notes</summary>

- The narrator only phrases computed facts and is refused if it adds a number.
- *Your data* reads real recordings but has been checked only on synthetic runs so far.
- A paired phone's cards are real measurements from that phone's microphone; the simulator's cards are synthetic and say so.
- The repair procedures are generic workshop practice; the motor's own manual comes first. No repair has been recorded in the field.
- The demo's voice is synthetic (Kokoro-82M, Apache-2.0), rendered from a script whose numbers come from the model.
- The decision log's seal shows the log was not edited; it is not a signature. A decision asked from the paired phone names the phone, not the person holding it.
- The vibration view is slowed and enlarged; its shape is the fault's physics, its size is not a measured displacement.
- The cluster's 24 sheds are synthetic. Frame rates have been measured on a PC only.
</details>
