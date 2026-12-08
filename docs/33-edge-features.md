# 33 · Five features that give the demo an edge

Each one shows its assumptions on screen. Anything simulated or estimated is labelled where it appears.

| § | Feature | Where | What is real, what is not |
|---|---|---|---|
| 10 | **Name that sound.** Five seconds of microphone audio, or a rulebook sound played aloud, scored against all ten rulebook faults with a % match. | `/identify` · `src/lib/analyse/fingerprint.ts` | It uses the same DSP as the cards: the envelope spectrum (BPFO and BPFI with sidebands), the plain spectrum (1×, 2×, and shaft orders 3–8), the slow loudness swing (rotor bars, belt flutter, lubrication), hiss and dropouts. Each of the ten rulebook sounds ranks its own fault first. It's a similarity from one clip, with no healthy baseline, and the page says so. |
| 1 | **Voice-call approval.** NAADI rings, reads the decision aloud in EN/HI/MR (browser speech where a voice exists, captions always), and the keypad answers: 1 approves and seals the receipt with `by: {name: 'Owner, by phone call', device: 'ivr'}`, 2 snoozes, 9 repeats. | the **Ring me** button next to Approve · `src/components/decide/CallSim.tsx` | It's simulated in the browser. A real call needs a telephony provider and its keys; the script and the keypad stay the same. |
| 5 | **Electricity cost of wear.** | Case file, under the cost · `src/components/case/PowerCost.tsx` | It's an estimate with its inputs shown: motor kW from the plate × 75 % load × hours/day × 26 days × the extra draw at full severity for the fault (1.5–4 %) × how far along the log path to failure the wear is now. Tariff and hours can be edited. There's no current clamp on this kit. |
| 11 | **Look ahead.** A slider on the floor, 0 to 12 days. | the floor's 3D shed · `src/lib/model/ahead.ts`, `ShedEngine.setFuture` | The hero follows its forecast's median path `d·e^{bt+at²}`: chains and floor rings turn watch, then act, and the motor stands still once `d ≥ 1`. Kampan shakes up to twice as hard. Other machines keep their last card. The slider is marked "Forecast". |
| 12 | **The ghost of the avoided failure.** | the floor, after approving | The shed drains to grey and jumps to the median failure day ("What you just avoided": date, 16 h down, the run-to-failure cost). It then returns to now with "₹… avoided". It's marked "Median forecast, not a recording". With reduced motion only the stamp shows. |

The Hindi and Marathi for all five are machine-drafted and marked `// needs native review`.
