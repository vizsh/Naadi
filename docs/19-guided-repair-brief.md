# 19 · Brief: the repair, step by step

The request, in the user's words, was loose: take more from KarKhana AI, research the market in depth, find what is lacking, and design one creative, visually striking, interactive 3D feature that solves it. Then turn that ask into a clear prompt and build from it. This document is that prompt, with the research and the gap that led to it.

## 1. What the research says

| Finding | Source | What it means for NAADI |
|---|---|---|
| Bearings are the largest single cause of induction-motor failure: about 41% in EPRI's utility survey, 44% in the IEEE-IAS industrial survey, 51% in the IEEE Gold Book appendix | [Reliability Magazine, motor failure statistics](https://reliamag.com/topics/guides/electric-motor-failure-statistics) | NAADI's hero repair, the drive-end bearing, is the commonest job a shed will face |
| Of premature bearing failures, SKF attributes about 16% to poor fitting and about 36% to poor lubrication | [Reliability Magazine, bearing failure causes](https://reliamag.com/topics/guides/bearing-failure-cause-statistics); [SKF, mounting errors](https://metalchallenges.skf.com/gl/mainpage_all_challenge03_gl_metals_MetalChallenges) | A correct prediction is wasted if the new bearing is hammered on or the drive is left misaligned: the repair itself causes the next failure |
| Only about 10% of the MSME workforce has formal vocational training, and about 69% of MSMEs struggle to find skilled people (KPMG and CII) | [People Matters on the KPMG study](https://www.peoplematters.in/article/leadership/why-indias-msmes-struggle-to-turn-skills-into-productivity-kpmg-answers-48707); [YourStory](https://yourstory.com/2025/05/msme-skilling-crisis-job-creation-india-2025) | The *mistri* doing the job is often self-taught. Classroom schemes are not reaching them; 71% of manufacturing MSMEs say government skill training did not help ([LatestLY](https://www.latestly.com/agency-news/business-news-71-of-manufacturing-msmes-say-govt-skill-training-schemes-didnt-help-report-6960320.html)) |
| Guided and AR work instructions are sold on first-time fix rates, but the published gains are vendor figures without independent baselines | [PTC](https://www.ptc.com/en/blogs/ar/improving-field-service-efficiency); [Vuzix](https://www.vuzix.com/blogs/white-papers/wearables-in-field-service) | Worth building, but NAADI claims no fix-rate improvement; it only records what each repair found |

## 2. The gap

Every predictive-maintenance product, NAADI and KarKhana included, stops at the work order. KarKhana has jobs, checklists and a tear-tag approval, and lists *digital work instructions*, a *voice-first technician mode* and *a skill matrix with a remote expert* as Next or Later in its ideation, unbuilt. Global tools (Augury, Tractian, Senseye) sell to reliability engineers who already know how to change a bearing.

Two things are missing:

1. **The repair itself.** The person who turns a prediction into uptime is a mistri with a spanner, and about a sixth of premature bearing failures start with how the last bearing was fitted.
2. **What the repair found.** No tool asks what was actually inside the housing, so the diagnosis never learns whether it was right.

## 3. The prompt

> **Build *The repair, step by step* (`/repair`): a 3D, guided teardown of the hero machine's motor for the mistri, which ends by recording what the repair found and showing what NAADI learns from it.**
>
> **Context.** NAADI (Next.js 16, React 19, three.js, zustand; design system in DESIGN.md) already predicts the fault, prices the repair windows and holds the owner's approval in a sealed decision log. Every number comes from `src/lib/model`. Synthetic data is labelled; no field results are claimed.
>
> **The 3D bench** (three.js, procedural, in the paper-and-ink world):
> - The hero motor on its base, built so it can come apart: frame with fins, terminal box, drive-end and non-drive-end shields with their bolts, fan and cowl, rotor and shaft, both bearings (balls, rings, seals), the V-pulley, the belt to the machine's pulley, the belt guard and the NAADI kit on the drive-end housing.
> - Props: a wall isolator with a lock and a red tag, a three-jaw puller, an induction heater, a straightedge, and a cloth on the floor where removed parts are laid out in order.
> - Each step is a pose: which parts are where, what is hidden, which parts the step acts on (drawn with a vermilion contour), and where the camera looks. Steps tween from one pose to the next (bolts spin out, the shield slides off, the rotor draws out, the puller grips, the new bearing glows on the heater and slides home). Under reduced motion, poses cut.
> - The removed bearing is drawn as NAADI predicted it: an outer-race spall in the load zone, an inner-race spall, or a dry, discoloured bearing, depending on the active fault. Orbit freely; hover any part for its name and what it does.
>
> **The procedure, by fault.**
> - Bearing faults (outer race, inner race, lubrication starvation on a sealed bearing): lock out and tag, remove the guard and belt, pull the pulley, take off the kit, cowl and fan, unbolt the shield and draw the rotor, pull the bearing (from the inner ring, never through the balls), inspect it, heat the new bearing to about 110 °C and push it on by the inner ring, reassemble, align and tension the belt, release the lockout, run, and teach NAADI the new normal.
> - Drive faults (unbalance, misalignment, looseness): the short procedures that fit them: clean and check the pulley and fan, realign with a straightedge and tension the belt, or check and tighten the foot bolts and the base.
> - For each step: what to do, the tools, an estimate in minutes, a safety note where it matters, and *why it matters* where a source supports it. Generic workshop practice only; no invented torque figures.
>
> **The panel beside the bench.** Step *n* of *m*, the instructions, tools, the time estimate against the repair window the owner approved, Back and Next (and the arrow keys), *Read aloud* (Web Speech), a step rail to jump anywhere, and real elapsed time per step.
>
> **Inspect, then close the job.**
> - At the inspection step the mistri records what was found: where (outer race, inner race, dry or discoloured, nothing visible) and roughly how big.
> - NAADI shows predicted against found, and the job closes as a record sealed onto its own SHA-256 chain (the same check as the decision log), downloadable.
> - *What NAADI learns:* the rulebook's prior for each cause, updated from this device's repair records with a Dirichlet count (20 pseudo-repairs at the current priors), shown as before and after. It is shown, not yet applied to the model; applying it is on the roadmap.
> - The last step links to the Live Lab to teach the machine its new normal.
>
> **When there is nothing to repair** (a healthy fortnight), say so and offer nothing to rehearse. When the owner has not approved, the page is a rehearsal and says so.
>
> **Quality bar.** No overlap from 360 px to 1920 px; the 3D stage keeps its own height and the panel scrolls inside its column. Keyboard and screen-reader usable: the step text is the content, and the 3D is illustration. Check desktop and phone width in the browser, then update the README, roadmap and docs.

## 4. Status

Built (30 November 2026) and checked in the browser at 1440, 1280, 1024 and 375 px:

- `/repair` (nav *Repair*, and *Walk through the repair* on the case file). A 15-step bearing job and 5- to 7-step drive jobs, chosen by the active fault; a healthy fortnight shows *Nothing to repair*.
- The bench: the motor as 24 separate parts and props on point paper, removed parts laid on a cloth in order, a vermilion contour on what each step works on, hover for each part's name. The old bearing is drawn as predicted: a spall in the load zone at 6 o'clock for an outer-race fault, on the inner race for an inner-race fault, a dry and discoloured bearing for starved grease.
- The panel: instructions, tools, estimate and real time on the step, safety and reasons, *Read aloud* (Web Speech, en-IN), the step rail, arrow keys.
- Inspection and closing: the finding and rough size; predicted against found; the record sealed with `sealRecord` (SHA-256 over canonical JSON); a downloadable log; each bearing cause's prior updated with 20 pseudo-repairs. After one confirmed outer-race repair, its prior moves from 18.0% to 21.9%.
- The *Watch it run* tour now walks four steps of the repair and stops at the inspection.
- `npm run test:ledger` covers repair records: they verify, key order does not change a seal, and an edit breaks the chain.

Not yet: Hindi and Marathi step text (the strings are English; the reader uses an Indian English voice), photos of the real parts, and applying the learned priors to the diagnosis.
