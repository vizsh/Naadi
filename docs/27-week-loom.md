# 27 · The week loom

The next twelve days as cloth, and NAADI's forecast as threads through it (docs/23 §2). It is on the
hero's case file, and under the floor's decision as **See the week**: closed by default, and loaded
only when opened.

## What it draws

- **The cloth is the shed's calendar** (`src/lib/model/calendar.ts`, `slotAt`):
  - working hours are dense weave
  - the Sunday off is loose weave
  - the scheduled power cut (Thursday 19 November, 14:00–18:00, only when the setup's power is
    *scheduled*) is a dashed gap
- **The threads are forty of the 2,000 futures** the forecast simulates, from `rul`'s opt-in
  `paths` option: the same seed and the same draws, so P10, P50, P90 and every cdf value are
  identical with it on.
  - **Shape:** each thread is `d(t) = d·e^{b·t + a·t²}`.
  - **Colour:** slate inside normal, amber past watch (0.08), vermilion past act (0.16).
  - **Knots:** a knot marks where that future breaks down (d = 1).
- **The repair card** is a punched card on its own track. Drag it, or use it as a keyboard slider
  (arrow keys an hour, Shift a day, Home and End).
  - **Before it:** threads that break down before the card keep their knot.
  - **After it:** the rest return to a new bearing's slate line.
  - **Snapping:** it snaps to the priced windows, within three hours, and so to the cut, where
    Thursday's window sits.

## The numbers

- **The cost function.** `expectedCostAt(r, t, scenario)` uses the same terms as `costs()`:
  `F(t)·breakdown bill + (1 − F(t))·(planned bill + output lost at that hour)`. A four-hour job loses
  no output on the Sunday off or inside the scheduled cut, and four hours otherwise.
- **The readouts** are the chance it breaks down first, the expected cost and the output lost. At
  the four priced windows they are the decision panel's own numbers.
  `costs()` and its four windows are unchanged and still drive the decision.
- **The sample.** "4 of these 40 threads break down before the card" is the sample; the percentage
  beside it is the model's, from all 2,000.

## What it does not do

Approve still books the agents' priced window, and the loom says so ("Approve books the agents'
priced window: … This loom is for comparing; nothing is sent from here"). The store has no chosen
time, and adding one would change what the agents draft and what the ledger seals. A slot chosen
on the loom is for the owner's eye.

## Checks

- `npm run test:loom`, for every kind of shed, fault and power setup:
  - the paths keep the same draws
  - each kept future reaches d = 1 exactly at its drawn time
  - `expectedCostAt` equals `costs()` at the four windows within ₹1
  - the calendar knows the cut and the Sunday
- `npm run check:baseline`: the model unchanged with the option off.
- `e2e/loom.spec.ts`:
  - dragging the card to the power cut reads Thursday's <0.1% and ₹1,280 with 0 h lost
  - Shift+→ moves a day into a working hour, with 4 h lost
  - Home reads ₹5,080 for today
  - the floor's panel opens on the window Approve books
