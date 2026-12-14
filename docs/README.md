# NAADI documentation

This folder is the engineering and design record of NAADI. Read it in order the first time; after that, each document stands alone.

| # | Document | Read it when you want to know |
|---|---|---|
| 01 | [Problem and users](01-problem-and-users.md) | why this exists, for whom, and how every field question became a feature |
| 02 | [Architecture](02-architecture.md) | how the app is put together: routes, components, state, the engine, data flow |
| 03 | [From signal to decision](03-signal-to-decision.md) | every equation, from a vibration window to a repair window priced in rupees |
| 04 | [Agents](04-agents.md) | who the agents are, which tools they may call, and where the owner's gate sits |
| 05 | [The digital twin](05-digital-twin.md) | how the 3D shed is built, painted, inspected and kept fast |
| 06 | [Design system](06-design-system.md) | the naksha world: tokens, rules, components and the reasoning behind them |
| 07 | [Data and validation](07-data-and-validation.md) | how the demo data is made, which public datasets validate the method, and what we must still prove |
| 08 | [Roadmap](08-roadmap.md) | what is built today, what is next, what is later |
| 09 | [Demo script](09-demo-script.md) | the four-minute walkthrough for judges |
| 10 | [Live Lab](10-live-lab.md) | how a phone becomes a sensor, and how it joins the shed floor as a tenth machine |
| 11 | [Model card](11-model-card.md) | how far to trust the numbers: the simulation study, what it changed, where it breaks |
| 12 | [Narrator](12-narrator.md) | how Claude phrases the owner's note without touching a number |
| 13 | [Setups](13-setups.md) | choose the shed, its hero's fault, wear, power and floor, or draw another fortnight; every page rebuilds from it |
| 14 | [Your data](14-your-data.md) | NAADI's pipeline on a real recording or a run-to-failure set, and how well it reads |
| 15 | [From prototype to pilot](15-from-prototype-to-pilot.md) | what deploying it tomorrow would take, and what to build in what order |
| 16 | [Frontend brief](16-frontend-brief.md) | the high-fidelity pass: what the audit found, the direction, type, layout, motion, components, charts and the realistic 3D shed, with how to check it |
| 17 | [Build brief: what a judge would find](17-build-brief-judged.md) | the gaps a judge and an automated reviewer would find, what was taken from KarKhana AI, and the brief for the device path, waterfall, tour and ledger |
| 18 | [Devices and the API](18-devices-and-api.md) | pairing a phone, what a card carries, limits, storage modes, the simulator and how to try it on a phone |
| 19 | [Brief: the repair, step by step](19-guided-repair-brief.md) | market research, the gap after the work order, and the prompt for the 3D guided repair that records what it found |
| 20 | [Brief: the prototype that presents itself](20-self-selling-film-brief.md) | the film: chapters, the before-and-after ending in numbers, kiosk looping |
| 21 | [Lyzr in NAADI](21-lyzr-integration-plan.md) | the AI layer on Lyzr agents: what each feature tries first, the number check, the cap, and how to switch it on |
| 22 | [Landing, demo, simulator, AI layer](22-landing-demo-simulator.md) | the separate landing page, the narrated demo and how it stays in sync, the fault simulator, the hardened Lyzr layer |
| 23 | [Next features](23-feature-plan.md) | the feature ideation refined against the code: each feature turns a number NAADI already has into something you can see or hear |
| 24 | [The stethoscope](24-stethoscope.md) | नाडी परीक्षा · Listen: a stethoscope on the shed, every machine sounding from its place |
| 25 | [Palette, sound and passport](25-palette-sound-passport.md) | the command palette, the quiet sound layer and the machine passport |
| 26 | [कंपन: see the vibration](26-kampan.md) | कंपन · Vibration ×400: the motor's vibration slowed and enlarged, over its healthy ghost |
| 27 | [The week loom](27-week-loom.md) | the next twelve days as cloth, with NAADI's forecast as threads through it |
| 28 | [Where the kit goes](28-kit-placement.md) | placing the kit on the motor, with AR on Android |
| 29 | [From a knock to a hole](29-knock-to-hole.md) | the signal processing, step by step, as something you can hear |
| 30 | [Two screens](30-two-screens.md) | the laptop on the owner's desk and the paired phone in their hand, working as one |
| 31 | [A prototype that sells itself](31-sells-itself.md) | the ideas for a demo that needs no presenter |
| 32 | [Try it for real](32-try-it-for-real.md) | ways for anyone to make a real fault happen, watch NAADI catch it, and leave with proof |
| 33 | [Five edge features](33-edge-features.md) | five features that give the demo an edge, each showing its assumptions on screen |
| 34 | [Your machine, Break it, Audience](34-your-machine-break-it-audience.md) | registering your own machine, the backend and its safeguards, breaking it yourself, and audience voting |
| 35 | [Seeing it and touching it](35-seeing-and-touching.md) | the live print, the spectrum comparison, the punched cards, day and night |
| 36 | [Scenarios](36-scenarios.md) | three days played by the app itself, narrated, with the transparency rail and what was averted; the rebuilt landing page |
| — | [Ideation](IDEATION.md) | the research and ideation the project started from |

Conventions used throughout:

- **Built** means it exists in this repository and runs. **Next** means it is designed and being built. **Later** means it is designed but not scheduled.
- Every number quoted from the demo (85.8 Hz, 88.6%, ₹21,308 …) is computed by [`src/lib/model`](../src/lib/model) from the synthetic demo shed. If the model changes, the numbers change; the docs quote the current build.
- Diagrams are SVG (in [`assets/`](assets)) or Mermaid, drawn in the same point-paper language as the app.
