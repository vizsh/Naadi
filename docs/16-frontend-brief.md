# 16 · Frontend brief: Naksha, high fidelity

This is the brief for NAADI's look-and-feel overhaul, written from the owner's request ("transform the website… more resolution, more clarity, more advanced, high tech and realistic, high-end components… from the tiniest detail to the biggest part… aligned with the backend") and an audit of every page at 1440 px and 390 px on 29 November 2026. The direction was chosen with the owner: **keep the naksha point-paper world and raise its fidelity**, rather than switching to a dark HUD (the anti-reference) or splitting into two worlds.

It is a brief for an agent or a designer: what to build, to what standard, and how to check it. DESIGN.md holds the tokens; where this brief changes a rule, DESIGN.md is updated with it.

---

## 1. The problem, from the audit

| Seen on | Problem |
|---|---|
| Every page | The setup bar takes two rows before any content, on every page, and dominates the first viewport. |
| Landing | No focal moment. The first screen is a headline next to a narrow strip; the 3D shed, NAADI's most impressive asset, is not on the landing at all. Chapters are short text and small figures inside cells sized to 74% of the screen, so most of each cell is empty. |
| Agents | Seven small objects on a large empty grid; a blank tape with a dotted margin; three equal columns below with uneven heights. |
| Live Lab | The idle state shows empty spectrum and waterfall boxes and a "how unusual" chart with no data. |
| Case file, Your data | Two-column grids whose regions differ in height, leaving holes; charts that don't fill their region. |
| 3D twin and agents scene | Procedural boxes with flat colour and ink edges: a technical drawing, not a shed. No material response, contact shadows, ambient occlusion, or detail where the fault lives (motor, bearing housing, belt). |
| Type | 15 px body and 17 px region titles across 1,000-px-wide regions read as small and timid. Numbers that matter (rupees, days, percentages) are set like body text. |
| Motion | Stepped two-frame changes everywhere; nothing moves with weight. No entrance, no continuity when a decision is approved, no count-up when a number changes. |
| Browser surfaces | Default selection colour, default scrollbars, default caret. |

## 2. North star

**"A drafting table in a working shed."** The paper, ink and punched cards stay: they are what makes NAADI recognisable to a weaver and memorable to a judge. Everything placed on that paper becomes *real*: the shed is a believable building with believable machines, lit by daylight through its skylights; the numbers are set like instruments; things move with weight and stop precisely, like a jacquard cylinder indexing.

Three words: **precise, physical, calm.** The wow comes from fidelity and choreography, never from glow.

## 3. Non-negotiables (kept from DESIGN.md)

- Point paper is the ground; regions are painted cells separated by gutters, not boxed cards.
- Amber and vermilion only for watch and act, always with their ISO shape and a word. Normal is unpainted.
- No glow, neon, bloom, gradient text, glassmorphism or purple. No kicker above a heading.
- Mono (Martian Mono) only for measurements, codes and tool calls.
- Synthetic data labelled as demo data. No number on screen that the model did not compute.
- Status never by colour alone; reduced motion respected; Devanagari-ready.

## 4. What changes

### 4.1 Resolution and type

- **Scale.** Body 16 px (17 px on wide screens), region titles 22 px, view headlines 40–56 px, the landing display up to 88 px (clamp), decision sentences 26 px. Line length 60–72ch.
- **Numbers as instruments.** Every number the owner acts on (rupees, days, percent, card counts) gets a display treatment: Martian Mono, tabular, large (32–64 px), with its unit set smaller beside it. They count to their value when they first appear and when a what-if changes them.
- **Weights.** Use Anek's full range: 300 for long lede text, 650–780 for headings, so hierarchy reads at a glance.
- **Crispness.** Hairlines at 1 device pixel (`0.5px` on 2× screens via `@media (resolution >= 2dppx)`), SVG strokes with `vector-effect: non-scaling-stroke`, canvases at device pixel ratio up to 2, `text-rendering: optimizeLegibility`, font features `ss01`/`tnum` where they help.
- **Browser surfaces.** Ink selection on paper, an ink caret, thin paper-and-ink scrollbars, `text-underline-offset: 3px`, 2-px ink focus rings at 2-px offset everywhere.

### 4.2 Layout: no empty space without a reason

- **Regions size to content**, never to the viewport. The landing's chapters size to their figure plus text; scroll pacing comes from the pinned visual, not from padding.
- **Grids pair by height.** Use explicit grid areas so tall regions sit beside two short ones, `grid-auto-flow: dense` where order allows, and charts that stretch to their region's height when they sit beside a taller one.
- **Leftover space carries content**: legends, the numbers a chart shows, a one-line *what this means*, or the next action.
- **Idle states are designed**, not blank: the Live Lab shows a live-drawn example of what will appear; the agents' tape shows the run's outline before it runs.
- **The setup bar becomes one compact row**: a scenario summary ("Powerloom shed · outer race · typical wear · scheduled cuts") with *Change*, which opens a sheet holding all the choices. One row on desktop, one line on phones.

### 4.3 Motion (replaces the "no easing" rule)

Motion is physical and precise: things move with weight, settle without bounce, and index like a jacquard cylinder. Built on **motion** (motion.dev, MIT).

| Token | Value | Use |
|---|---|---|
| `snap` | 120 ms, `cubic-bezier(0.2, 0, 0, 1)` | toggles, segments, hover |
| `settle` | spring, stiffness 380, damping 38 (no overshoot) | panels, sheets, cards moving into place |
| `index` | 70 ms steps | punched cards advancing (kept from the jacquard idea) |
| `reveal` | 600 ms, `cubic-bezier(0.16, 1, 0.3, 1)` | one authored entrance per view |
| `count` | 900 ms, ease-out | numbers counting to their value |

- **One focal moment per view**, not entrances on every block. The landing's is the camera flying into the shed; the floor's is the decision panel's numbers counting; the agents' is the card travelling the handoffs; the case file's is the spectrum drawing in.
- **Continuity:** approving a repair animates the repair card filling in every record on screen; changing a scenario cross-fades the page instead of a hard remount.
- **Reduced motion:** no camera flights or travelling, instant counts, opacity-only changes.

### 4.4 Components (React Bits and motion, restyled)

From **React Bits** (MIT + Commons Clause; source copied in and restyled to paper and ink, never used in its default neon look):

| Component | Where | Why |
|---|---|---|
| `CountUp` | every rupee, day and percent the owner acts on | numbers that arrive, and re-count when a what-if changes them |
| `SplitText` | the landing display headline only | one authored entrance for the opening line |
| `DecryptedText` | rule IDs and tool calls as the agents print them | a deliberate "reading" effect for codes, within the mono rule |

From **motion**: layout animations for the setup sheet, decision panel and queue reordering; `AnimatePresence` for drafts appearing at the gate; `useScroll` for the landing's camera path.

Upgraded in place:

- **Buttons:** 44-px targets, a pressed state that moves 1 px, an inline progress state for actions that take time.
- **Status:** a status pill pairing ISO shape, word and colour, used everywhere a state is shown.
- **Tooltips:** pointer-following, with a small leader to the mark they describe.
- **Tables:** sticky headers, tabular numbers, row hover on paper step.

### 4.5 Charts

- Data-aligned point paper behind every chart (already the rule); now **crisp at device resolution** and **interactive**: a crosshair cursor that snaps to the nearest card or bin and reads out every series at that position.
- Lines draw in once (stroke-dash reveal, `reveal` timing), then update in place when the replay or a what-if changes them.
- Forecast fans get a subtle hatch instead of a flat grey, so they read as uncertainty and print well.

### 4.6 The 3D shed (the biggest change)

Goal: an owner recognises a real shed; a judge sees a twin tied to data.

**Rendering:**
- Physically based materials: painted cast iron for loom frames, machined steel for shafts and pulleys, enamel on motors and pumps, rubber belts, galvanised roof sheet, brick, unpainted concrete plinths. Roughness and metalness set per material; small procedural textures (canvas-generated grain, wear and paint chips) so nothing is a flat colour.
- Soft shadows from a sun through the skylights; ambient occlusion (three.js GTAO pass) so machines sit on the floor; a neutral room environment for reflections on steel. ACES tone mapping. No bloom, no glow.
- Quality tiers: full (AO, shadows at 2048) on desktop; reduced (no AO, 1024 shadows) on phones and when the frame time is high.

**The building:** brick walls with plaster, steel trusses, a corrugated roof with skylight panels, tube lights on chains, ceiling fans turning slowly, a distribution board with meter, conduits running to each machine, stacked warp beams, cloth rolls and crates, a worker's stool. The point-paper floor stays as the drawing surface the shed stands on.

**The machines:** a TEFC motor with cooling fins, a terminal box and a readable nameplate on every machine; belts with guards; the loom's crank, sley and heald motion; the chakki's stone and hopper; the pump's gauge and pipework.

**The product, in the scene:** the NAADI kit, a small box on each motor's drive-end bearing housing with a status LED in its state colour and a cable to a gateway on the wall.

**Data made visible:**
- the card chains (kept)
- floor paint (kept)
- in a power-cut card, the lights go out and the looms stop
- the forecast scrub grows the spall to the breakdown day

**The landing hero:** the shed fills the first screen behind the headline. Scrolling flies the camera from the doorway to Loom 03's motor, then to its bearing, chapter by chapter, in step with the pinned record.

### 4.7 Page by page

| Page | Upgrade |
|---|---|
| Landing | Full-bleed 3D hero with the scroll camera; chapters sized to content beside the pinned record; numbers counting; the end doors as one dense band |
| Shed floor | Realistic twin; compact scenario row; decision numbers counting; *Every machine, now* tiles paired with the decision column so neither leaves a hole |
| Case file | Charts with crosshairs; regions paired by height; the bearing and fault sketches at device resolution |
| Agents | Larger agents filling the stage; realistic materials; a tape that shows the run's outline before it runs; drafts that slide into the gate |
| Live Lab | Designed idle state with a ghost spectrum and sample cards; larger live readouts |
| Your data | Paired grid; the trend and spectrum stretch to match; crosshair readouts |
| Rulebook, model card | Same type and number treatment, paired grids |

## 5. Performance and quality budgets

- Largest contentful paint under 2.5 s on a mid laptop; the 3D loads after the first paint, with the current scene as a fallback.
- 60 fps on a mid laptop at the full tier, 30 fps on a mid phone at the reduced tier; under 200 draw calls through instancing and merging; textures generated once and shared.
- No layout shift from late fonts (`font-display: swap` with matched fallbacks) or from the 3D canvas (reserved space).
- Lint, type check, `test:model`, `test:analyse` and the build stay green.

## 6. How to check it

Run every page at 1440 × 900 and 390 × 844, in one batch, and check:

1. No region with more than a quarter of its area empty without a reason.
2. The first screen of every page shows its subject, not chrome.
3. Every number the owner acts on reads at arm's length.
4. One focal motion per view; nothing else animates without a reason.
5. The 3D shed reads as a building and the machines as machines; the kit is visible on the motors.
6. Contrast, focus rings, keyboard paths, reduced motion.
7. No console errors.

## 7. Status

Built (29 November 2026):

- **Landing:** a full-screen 3D flight into the hero machine's bearing, with captions from the model.
- **The shed:** building, motor detail, the NAADI kit, ambient occlusion, power-cut state, in all three sheds.
- **The rest of the app:**
  - the compact setup row
  - counters on rupees, percentages and the model card's results
  - agents framed tighter, with decoding tool calls and a ghost tape
  - type, crispness and browser surfaces
  - grids paired by height on the floor, case file, *Your data* and rulebook (the detail pinned beside the list)
  - the model card's results as instruments
  - chart traces that draw in as they scroll into view (CSS scroll-driven, static elsewhere)
  - crosshair readouts on the *Your data* trend and envelope spectrum (the spectrum and forecast already had them)

Built (30 November 2026): **vibration and heat views in the twin.** A switch on the shed (*Cards · Vibration · Heat*) draws, in ink like the rest of the drawing:

- **Vibration:** ripples that spread across the floor around each machine, plus a slight shake, in proportion to how often its velocity channel left normal over its last twelve scored cards.
- **Heat:** rings that rise and widen over each motor, in proportion to its temperature channel over the same twelve cards.

The legend under the view and the machine's hover tag say exactly that ("velocity left normal on 7 of the last 8 cards") and that it is read from the cards, not a measured mm/s or °C. Machines whose card is off stand still, and nothing shakes during inspection.

Built (30 November 2026, later):

- **Machines modelled in Blender, with baked lighting.** `scripts/blender/naadi_machines.py` builds each machine's static body (loom frame and side castings, chakki stones and hopper, pump volute and base, the motor's finned frame) to the engine's own dimensions, with bevels, and bakes ambient occlusion in Cycles into a second UV set. The GLB files are in `public/models/` (about 0.2 to 0.3 MB each). The engine loads them after the first paint and swaps them in for the procedural static meshes, keeping its own materials and taking only the baked occlusion. Moving and inspectable parts (heddles, sley, shuttle, flywheels, the bearing, the motor's bell and cowl) stay procedural. If a file fails, the procedural shed stays.
- **The cluster map** (`/cluster`): 24 sheds of the chosen kind around its town (Ichalkaranji, Amravati or Yavatmal). Each is a full NAADI run with its own setup. They are drawn on an OpenFreeMap map restyled to paper and ink with ISO status pins, beside *the technician's week*: sheds to act on first, most rupees at stake first. *Open this shed* loads that shed's exact setup on the floor. Without signal the map falls back to the same positions drawn on paper. Sheds, positions and readings are synthetic.
- **The page ground is a loom's warp**, not a grid: fine threads that sway slowly and part around the pointer (React Bits *Waves*, in grid ink at low opacity). The 3D floor and the charts keep their point paper.
- **A frame-rate readout** on the shed: frames per second, frame time, draw calls, and whether ambient occlusion is on, stepped down or off. Phones and small screens start on the light tier (no ambient occlusion, no ink edges, smaller shadow map). Any device that runs slower than 30 ms a frame for two seconds steps down by itself. Static meshes are merged per material, so draw calls fell from about 1,850 to about 1,000 on the high tier and from about 960 to about 420 on the light tier.

Measured on the development PC's GPU only: about 135 fps on the high tier at 1440 × 900, and about 164 fps on the light tier at a phone-sized window. **No phone has been timed yet.** To time one, run `npm run dev -- -H 0.0.0.0 -p 3001` on a PC, open `http://<the PC's address>:3001/floor` on a phone on the same Wi-Fi (or open the deployed site), wait ten seconds and read the line under the shed.

Not yet:
- a frame rate measured on a real mid-range phone
- AR, 3D audio
