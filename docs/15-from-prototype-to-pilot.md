# 15 · From prototype to pilot

What NAADI would need to be used tomorrow on a real shed floor, and how to make it more accurate, weigh more, cover more machines and be easier to install. Written against the code as it stands (27 Nov 2026). Everything here is a plan, not a claim: no pilot, customer or field result exists yet.

## Where it stands

| Piece | Today | Real or synthetic |
|---|---|---|
| Physics, change point, forecast, Bayes, rupees | built, checked (`test:model`), calibrated on simulated bearings | maths real, data synthetic |
| Setups: shed, fault, wear, power, floor, orders, kit | built | synthetic generator |
| Live Lab: phone microphone as a sensor | built | **real signal** |
| Your data: the full pipeline on a recording or a run-to-failure set | built, checked (`test:analyse`) | **real signal**, checked on synthetic runs only |
| Agents, owner's gate, drafts | built, nothing is sent | deterministic tools; the narrator needs a key |
| Offline: every page cached, decisions on the device | built | real |
| Sensors in a shed, a server, alerts, technicians, field data | none | — |

The gap to a pilot is not the maths. It is a sensor on the machine, a way for its cards to reach the owner when he is not looking at a browser, and proof on real failures.

## 1. The pilot, if it started tomorrow

### The smallest pilot that would prove anything

One powerloom shed (6–10 looms, one owner, one technician he already uses), 90 days. Success is decided in advance:

| Measure | Target |
|---|---|
| A real fault caught before it stopped a machine | at least one, with ≥ 3 days' warning |
| False alarms (act cards on a machine that needed nothing) | ≤ 1 per machine per month |
| Owner's approvals of NAADI's suggested windows | ≥ 70% |
| Rupees: planned repairs against the owner's own breakdown history | reported, whatever it shows |
| Sensors still reporting at day 90 | ≥ 90% |

### What has to exist for that (must-haves, in order)

1. **A sensor kit on each machine.** An ESP32-S3 board, a MEMS vibration sensor with the bandwidth for envelope analysis (ST IIS3DWB, about 6 kHz flat, or an analog ADXL1002 through the ADC), a split-core current clamp (SCT-013) for load and on/off, an IR or contact thermometer on the drive-end housing, a MEMS microphone. Epoxy or magnet mount on the drive-end bearing housing, an IP54 box, mains power with a supercapacitor to finish a write in a cut. Rough bill of materials ₹1,500–2,500 a machine at pilot volume; to be priced properly.
2. **Firmware that computes cards on the device.** The 21 features and two spectra in `src/lib/analyse/dsp.ts`, ported to C: one second at 20 kHz every ten minutes, a card every six hours, a few kilobytes a day per machine. Current decides the regime and skips off or idle running. Store-and-forward for a week without signal. Over-the-air updates.
3. **A way out of the shed.** BLE to the owner's phone (the PWA already runs offline), or a Wi-Fi/4G gateway for the shed publishing over MQTT. Both, eventually; BLE first because it needs no new connection.
4. **A small server.** MQTT in, a time-series store (Postgres with TimescaleDB, or Supabase), the same pipeline as `/analyse` scoring each card, a normal re-learned per machine and regime, the forecast and ranking, and an outbox. One tenant per shed, login by phone OTP.
5. **Alerts where the owner already is.** WhatsApp (the Business Platform, with approved message templates): one message a day at most, a card image, *Approve* or *Not now* as buttons. An SMS fallback. Nothing outward without his tap, as now.
6. **Onboarding in fifteen minutes.** Scan the QR on the kit, photograph the motor nameplate (rpm and frame size read from it; the bearing looked up from the frame), say which machine it is, and leave it. NAADI learns normal over the first 3–7 days of running, per regime, and says when it has.
7. **The repair log.** One tap when the technician has been: what he found, what part, what it cost. This is the ground truth everything else is tuned on.
8. **Data and consent.** The shed's data belongs to the owner; it is used for his machines and, only with his consent, anonymised to improve the rulebook. Written to India's Digital Personal Data Protection Act, 2023. The worker's voice notes are opt-in and stay on the device unless shared.
9. **Running it.** A sensor that stops reporting is itself a card (rule SNS-00 already exists). A weekly check per shed of false alarms against the budget. A way to mute a machine under repair.

## 2. Accuracy

Each step has a check that says whether it helped, as the model card does today.

| Step | Why | How it is checked |
|---|---|---|
| **1. Score the public sets** | the forecast and ranking are calibrated on our own simulation only | drop NASA IMS (run-to-failure, 2004), CWRU (seeded faults), Paderborn (real damage), XJTU-SY (run-to-failure) onto `/analyse` and a Node runner; publish warning time, P10–P90 coverage and the confusion matrix on the model card, including where it is wrong |
| 2. A normal per operating regime | a loom at full weft and at idle sound different; one normal for both raises false alarms | cluster cards by motor current; a normal per cluster; false alarms per machine-month before and after |
| 3. Speed every card | VFD pumps and loaded looms change speed; a wrong speed hides the tone (docs/14) | order tracking from the 1× line or a cheap Hall sensor; tone heights with and without |
| 4. Find the band where impacts ring | the fixed 1–12 kHz band misses quieter faults | spectral kurtosis (the kurtogram) per machine; days of warning on IMS before and after |
| 5. Cepstrum and sidebands | gear mesh, looseness ladders and inner-race sidebands are families, not single lines | cepstral peaks as evidence terms; confusion matrix on CWRU and Paderborn |
| 6. Learn the likelihood ratios | the rulebook's ratios are reasoned, not fitted | Bayesian update of each ratio from the repair log; a shed's own ratios after twenty repairs |
| 7. A forecast that updates | the growth fit restarts every card | a particle filter on the wear state, or Bayesian updating of the growth rate; coverage on IMS |
| 8. A prior from the fleet | a new machine has no history | hierarchical growth priors by machine type and bearing; warning time on a machine's first fault |
| 9. Covariates in the hazard | heat, load and how long since greasing change how fast bearings wear | a proportional-hazards term per covariate; calibration with and without |
| 10. Intervals that hold | P10–P90 should contain the failure 80% of the time on real data, not only ours | conformal calibration of the forecast on the repair log |
| 11. A false-alarm budget across machines | ten machines at 1% each is one alarm in ten cards | false discovery control across the shed |
| 12. Re-learn after a repair | a new bearing is a new normal | the repair log resets the normal, and the first days after are scored against the old one to confirm the fix |

## 3. More factors in the decision

Today the rupees weigh downtime, margin and wages, the part with a rush premium, a call-out, secondary damage, the order book, power cuts and stock. A real owner also weighs:

| Factor | What it changes |
|---|---|
| The production plan | a loom running a rush order is worth more today than next week |
| Which machine is the bottleneck | the chakki that feeds four looms is worth more than one loom |
| The DISCOM's cut schedule | free repair windows, from the utility's published schedule instead of a fixed Thursday |
| Tariff by time of day | running through peak hours costs more |
| The technician's week | when he is free across all his sheds, and how far away |
| The dealer's stock and lead time | from the dealer, not a switch |
| Several machines at once | one technician visit for three repairs instead of three visits (a small scheduling problem) |
| Safety | some faults (a pump seizing dry, a loose loom shuttle) are not a rupee question |
| Credit | whether the owner can pay for the part this week |

## 4. More scenarios, machines and use cases

**Machines that share the problem** (motors, bearings, belts, no maintenance team): rice and dal mills, oil expellers, sugarcane crushers, cold-storage and dairy-chiller compressors, agricultural pump sets, small foundry blowers, CNC spindles and air compressors in machine shops, gensets, lifts and water pumps in housing societies, hospital suction and oxygen concentrators.

**New fault families** for those machines: gear mesh and broken teeth (expellers, crushers), cavitation and dry running (pumps, partly built), electrical faults (rotor bars, eccentricity at twice line frequency, from the current clamp), compressor valve faults, belt resonance, soft foot.

**New users:**

| User | What NAADI gives them |
|---|---|
| The owner | which machine, which day, what it costs (today) |
| The technician | a week of jobs ranked by risk and rupees across sheds, the part to bring |
| The bearing dealer | demand forecast from the summed failure probabilities in his area |
| The motor rewinder | electrical faults before the winding burns |
| A cluster or cooperative | a shared technician and bulk parts across 50 sheds |
| The machine's maker | how his machines fail in the field |
| A lender or insurer | machine health as evidence for a loan or a cover, only with the owner's consent |
| Government schemes for small units | condition monitoring as part of quality and energy programmes |

## 5. Visuals and creative elements

- **The card as the message.** The WhatsApp alert is an image of the machine's card chain, the same punched card as the app, readable without reading.
- **Point the phone at the machine.** The camera recognises the machine by its QR and overlays its last twelve cards and state (WebXR in the browser, no app).
- **Hear the difference.** The owner plays this week's sound against the first week's, from his own sensor (the case file does this with synthesised sound today).
- **A shed poster.** A weekly A4 of every machine's chain, printed by the dealer, for the wall by the switchboard.
- **The machine's passport.** Every card, repair and part since installation, as a PDF that goes with the machine when it is sold.
- **A cluster map.** For a cooperative or dealer, every shed on a map, coloured by its worst machine.
- **A voice that speaks Marathi.** The owner's note read aloud in his language, from the narrator's checked text.

## 6. Easier to adopt

- **Start with a phone.** The Live Lab already learns a machine's normal from a phone. A free tier of a weekly phone recording per machine, run through `/analyse`, lets an owner try NAADI before buying a kit.
- **Sold and fitted by people he trusts.** Bearing dealers and motor rewinders install the kit when they are there anyway, and earn on the parts NAADI's forecasts bring them.
- **No app to install.** The PWA and WhatsApp; nothing from a store.
- **Priced per machine per month,** or the kit plus a year, so the first saved breakdown pays for it. To be tested in the pilot, not assumed.
- **Works without signal,** as it does today; syncs when it can.

## 7. Order of work

| When | Work | Done when |
|---|---|---|
| Now (built) | *Your data*: the pipeline on real recordings | `test:analyse` passes; a WAV and an IMS-style set read end to end |
| Next 2 weeks | score NASA IMS and CWRU through `/analyse` and a Node runner; publish on the model card | numbers on `/model`, including failures |
| Next 2 weeks | regime normals and per-card speed in the pipeline | false alarms and tone heights checked on IMS |
| Weeks 3–6 | the kit: firmware porting `dsp.ts`, BLE to the PWA, five units on a bench motor with a seeded bearing fault | cards from the kit match `/analyse` on the same signal |
| Weeks 5–8 | server, phone-OTP login, WhatsApp templates, repair log | a card from the bench reaches a phone as a WhatsApp image |
| Weeks 8–20 | the 90-day pilot in one shed | the targets in section 1, reported whatever they show |
| After | technician week, dealer demand, learned likelihood ratios, more machine types | each with its own check |

## What not to do

- Claim field accuracy from synthetic checks. The model card and docs keep the two apart.
- Let any agent send anything without the owner's tap.
- Collect workers' voices without consent, or sell a shed's data.
- Add a neural network before the repair log exists to train and check it on.
