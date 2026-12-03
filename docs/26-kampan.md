# 26 · कंपन: see the vibration

On an inspected motor, **कंपन · Vibration ×400** plays the motor's vibration slowed forty times
and enlarged four hundred times. Its healthy place stays as a faint ink ghost outline, so you see
how far each part has moved. A label says what moves and where to look.

## Each fault moves as its physics says

The motion comes from one pure module, `src/lib/twin/motion.ts`. The 3D engine and the 2D sketch
both draw from it, at the shed's own speed and the bearing's own geometry (`defectFactors`).

| Fault | What moves | Rate in the machine (÷ 40 on screen) | Label |
|---|---|---|---|
| Outer race (`bpfo`) | the drive-end housing knocks, then dies away | BPFO (85.9 Hz for Loom 03) | check the bearing |
| Inner race (`bpfi`) | the same knock, swelling and fading once a turn as the spall turns through the load zone | BPFI, modulated at 1× | check the bearing |
| Unbalance (`shaft1`) | the shaft's centre traces a circle | 1× | check the pulley's balance |
| Misalignment (`shaft2`) | the coupling rocks end to end, along the shaft | 2× | check the alignment |
| Looseness (`harmonics`) | the base lifts and drops on its bolts, only upward | 1×, with 2× and 3× | check the foot bolts |
| Dry grease (`broadband`) | a fine shiver across the housing, no single rate | — | check the grease |

- **Size.** How far each part moves is the model's severity at the replayed card (`severityAt`), so
  scrubbing the replay makes the motion grow.
- **Gain.** The gain is fixed, and the screen says "Motion ×400, slowed ×40: the shape from the
  fault's physics, the size from the model's severity". Neither is a measured displacement.
- **The rate on screen** is shown with the machine's own rate, e.g. "2.15 a second on screen
  (85.9 Hz in the machine, ÷ 40)".

The other machines' faults come from the rule their profile cites (`src/lib/twin/family.ts`, shared
with the stethoscope).

## Where it shows

- **On the shed:** inspect a motor, then **कंपन**. Inspecting closes the card record's drawer, which
  would otherwise cover the motor.
- **In the simulator:** a **How it moves** panel shows the injected fault's movement in ink, at the
  simulator's severity and speed, so changing the fault there changes the motion.
- **Reduced motion:** nothing moves. A still diagram shows arrows and hatching for which way and how
  far each part goes.
- **No WebGL:** the simulator's sketch carries the same motion.

## Checks

`npm run test:motion`, for every kind of shed, measured from the motion itself:
- every family maps to its motion
- knocks are SLOW/BPFO and SLOW/BPFI apart, and the inner race swells once a turn
- the orbit is a circle at 1× ÷ 40
- the rock is axial at 2× ÷ 40
- the rattle is at 1× ÷ 40 and only lifts
- a healthy machine, or severity 0, does not move

`e2e/kampan.spec.ts` covers the shed, reduced motion and the simulator.
