# 36 · Scenarios: the app plays a day that matters

A judge has a few minutes and no one to click for them. The narrated walkthrough (`/?demo=1`,
[docs/20](20-self-selling-film-brief.md)) tours the product. The scenarios do something else:
each one is a real day in a small factory, played by the app itself in story form, from the first
warning to the repair, narrated and captioned. Beside it, a rail shows what NAADI is computing. It
ends on what was averted, in rupees and hours.

Open [`/scenarios`](https://naadi-iota.vercel.app/scenarios), press **Play all three** on the
landing page's **See it at work** shelf, or link straight to one:
`/?scenario=rush`, `/?scenario=phone`, `/?scenario=stop`, or `/?scenario=all` for all three back to
back (about nine minutes).

## The three days

| | The rush order | Only a phone | Stop it now |
|---|---|---|---|
| Where | Shed 2, Ichalkaranji (powerloom) | Girni 1, Amravati (flour mill) | A lift-irrigation pump house |
| Owner (demo) | Anil Mane | Farida Shaikh | Ganesh Pawar |
| Machine and fault | Loom 03, bearing outer-race defect, wearing fast | Chakki 3, belt or shaft misalignment | The pump, a lubrication fault that accelerates |
| Listening | The ₹1,500 clip-on kit | The owner's phone, on a noisy floor | The clip-on kit |
| Power | Scheduled cuts | Scheduled cuts | No scheduled cuts |
| Orders | A rush order due Saturday | Normal | Normal |
| What it teaches | Thursday's power cut, not Sunday | A phone is enough, and it says how sure | Stop today: four hours, not sixteen |
| Saved, as the model computes it today | ₹28,104 on one loom | ₹15,032 on one chakki | ₹13,812 on one pump |

Each scenario is a setup ([docs/13](13-setups.md)) plus a list of beats, in
[`src/lib/demo/scenarios.ts`](../src/lib/demo/scenarios.ts). Change the model and every number in
the story changes with it: nothing in the narration is typed in except words.

## How one plays

1. **The opening card.** The title, one line of story, and the cast: owner (tagged *demo*), place,
   machine with its nameplate, how it is listened to, power and orders. A line drawing of the machine
   draws itself.
2. **Four acts.** Each act opens on a card with the hero machine's fortnight as a strip of punched
   cards, the act's moment marked on it.
3. **Beats on the real app.** Between cards the scenario drives the working pages: the floor, the
   replay, the stethoscope, the spectrum, the forecast, the causes, the priced repair windows, the
   agents, the owner's approval and the repair bench. A shutter of index cards covers each page
   change. A spotlight and a cursor show where to look, and the caption lights up word by word with
   the voice.
4. **The approval is real.** The scenario taps **Approve**, and the decision is sealed onto the
   tamper-evident log with its SHA-256 hash, which the rail shows.
5. **The ending: what NAADI averted.** Two lanes run on one clock: without NAADI, nothing is recorded
   until the machine seizes; with NAADI, the first warning, the evidence darkening, and the repair
   landing in the chosen window. Then two ledgers, built line by line as the playhead passes. Then the
   saved figure, the warning days, output lost (16 h → 0 h for the loom), and the stake across the
   cluster (₹2,85,412 across 26 sheds near Ichalkaranji). Last, what it took: the kit or the phone,
   one tap, and the minutes at the bench. From there: **Next**, **Watch again**, **Explore this
   shed** or **Close**.

## Transparency: what is live and what is played

The rail on the right, **What NAADI is doing**, is the honest half of the story. For each beat it
lists the calls the page makes into the model, with their results, for example
`fitGrowth(cards 25–56)` with the machine's own degradation curve, or `price(Today)` with the chance
of failing first and the rupees. Where a formula decides
something it is printed in full, and the scenario's setup is listed at the foot. Each beat carries a
mark:

- **Computed now by the model.** Read from this scenario's setup, in your browser.
- **A staged tap, live results.** The tap is played; everything it sets off is real (the approval,
  the repair).
- **Played by the scenario.** The people and the owner's choices are demo data (the opening).

On a desktop the rail sits beside the app. On a phone it folds away and a one-line ticker shows the
latest call instead; the **Transparency** button opens it at any size.

The ending's sums come from `avertedOf()`. The breakdown ledger has the stopped hours at the
machine's hourly output, the part at an emergency premium, the call-out, and the chance of
secondary damage. The planned ledger has the part and labour, any output lost in the chosen window,
and the risk of failing first: E = planned + F·(breakdown − planned), where F is that chance. **How it adds up**
on the landing page shows the same two ledgers and the formula.

## Leaving it as you found it

A scenario borrows the app: its own setup, a sealed log entry, a repair record, the page you were
on. Before it starts, the player keeps a copy of your setup, decisions, log, repairs and page, and
puts them back when it stops or ends. The copy is also kept in this tab's session storage, so a
reload in the middle of a scenario still gives you your state back. **Explore this shed** is the
one exit that keeps the scenario's setup, on purpose.

## Controls, access and motion

- Captions are always on. Speeds run from 0.75× to 1.5×, and **Sound** mutes the voice without
  stopping the story.
- Keyboard: <kbd>Esc</kbd> stops, <kbd>Space</kbd> or <kbd>K</kbd> pauses, and <kbd>←</kbd>
  <kbd>→</kbd> jump between beats. The timeline buttons jump to any beat. Clicking the app outside
  the panel pauses, so you can look around.
- No audio before a gesture: **Play** is the gesture. If the browser still blocks the voice, the
  panel says so and the captions carry on.
- Reduced motion: cards land at once, the shutter and drawings are still, and the spotlight jumps
  instead of gliding.
- Works at 375 px. The panel stacks into three rows and the cards clear it.

## Languages and narration

English and Hindi have their own voices. Marathi shows Marathi captions over the English voice, as
the walkthrough does (Kokoro has no Marathi voice). Hindi and Marathi text is marked for native
review.

```bash
npm run story:script            # writes src/lib/demo/stories.json from the scenario texts
npm run story:voice             # Kokoro, English  → public/demo/stories/     (45 clips, 452.6 s)
npm run story:voice -- --lang hi  # Kokoro, Hindi  → public/demo/stories/hi/  (45 clips, 498.6 s)
```

Clip timing comes from the rendered audio, so the word-by-word captions and each beat's actions stay
in step at any speed. With no audio, a beat lasts as long as its words take to read.

## The landing page, rebuilt around the same idea

- **Step inside** is now an explorer: six screens from the working app (floor, case file, inside the
  motor, the repair bench, the agents at the owner's gate, the fault simulator). Each is pinned with
  numbered notes on what to look at. It moves on by itself every 6.8 s and holds on hover, on focus,
  on **Pause**, and when it is off screen. It is a keyboard tablist (arrows, Home, End).
- **The same fortnight, twice** is now an instrument: the two lanes run as the section comes into
  view, three readouts (what it costs, output lost, warning) land as the playhead reaches them, and
  the saved figure follows. **How it adds up** opens the ledgers and the formula. With no script it
  shows the finished state.
- **See it at work** is the scenario shelf: three slates with their drawings, the saved figure and a
  play button each.

## The walkthrough's panel, from the first card

**Watch the demo** used to open on its title card with no controls. The panel now shows from the
first card, above it, so pause, speed, sound and stop are there from the start. Starting a scenario
stops the walkthrough. Fixed at the same time: pressing **Watch the demo** before the player had
loaded left a flag behind that replayed the demo on the next page load.

## Files

| File | What it does |
|---|---|
| [`src/lib/demo/scenarios.ts`](../src/lib/demo/scenarios.ts) | The three scenarios, their beats, the trace for the rail, and the averted sums |
| [`src/components/scenario/ScenarioPlayer.tsx`](../src/components/scenario/ScenarioPlayer.tsx) | The engine: snapshot and restore, beats, page actions, spotlight, shutter, rail, panel, keyboard |
| [`src/components/scenario/Cards.tsx`](../src/components/scenario/Cards.tsx) | The opening, act and ending cards, and the two-lane fortnight shared with the landing page |
| [`src/components/scenario/drawings.tsx`](../src/components/scenario/drawings.tsx) | The line drawings of the loom, the chakki and the pump |
| [`src/components/scenario/start.tsx`](../src/components/scenario/start.tsx), [`ScenarioLazy.tsx`](../src/components/scenario/ScenarioLazy.tsx) | Starting a scenario from a button or `?scenario=`, and loading the player only when it is needed |
| [`src/components/scenario/Scenarios.tsx`](../src/components/scenario/Scenarios.tsx) | The `/scenarios` page |
| [`src/components/landing/Explorer.tsx`](../src/components/landing/Explorer.tsx), [`Fortnight.tsx`](../src/components/landing/Fortnight.tsx), [`Shelf.tsx`](../src/components/landing/Shelf.tsx) | The three new landing sections |
| [`src/lib/text/scen.ts`](../src/lib/text/scen.ts), `scen.hi.ts`, `scen.mr.ts` | Every word, in three languages |
| [`scripts/story-script.ts`](../scripts/story-script.ts), [`scripts/demo-voice.py`](../scripts/demo-voice.py) | The narration script and the Kokoro render |
| `src/app/scenario.css`, `src/app/landing.css` | Their styles: paper and ink, stepped motion, no glow |
