# 25 · The palette, the sound layer and the machine passport

Three small tools from [docs/23](23-feature-plan.md), each loaded only when used.

## Ctrl/⌘ + K: go to anything

**Opening it.** Ctrl/⌘ + K, `/` when not typing, the **Search** button in the header, or the
phone's More sheet opens a palette.

**What it finds:**
- every machine in every kind of shed. One in another shed is a full load with the shed in the
  address (`/machine/C03?shed=flourmill`), so the setup is right before the page renders.
- each shed's worker's note: typing "खट" finds Sunita's "खट-खट आवाज येतोय"
- every view
- every rule, matched through its fault's name in English, Hindi and Marathi
- the current repair's steps
- actions: replay the fortnight, open the case file, listen to the shed, print the passport, open
  the card record, and **go to the repair decision**. It only takes you there: the palette never
  approves.

**Matching.** One search covers all three languages at once (`src/lib/search.ts`). A term that
starts with the query ranks above a word inside a term, which ranks above the query anywhere
inside. Every word of the query must match. There is no search library.

**Keyboard and focus.** It is a native `<dialog>`: focus stays inside, the arrow keys, Home and End
move, Enter goes, and Esc closes and returns focus. Recent choices show when it is empty.
`/rulebook#ID` and `/repair#step-ID` open a rule or a step directly.

## A quiet sound layer

**Off by default.** With it off, no AudioContext is made and its code is not loaded.

**The three sounds.** Switched on (in the header, or the phone's More sheet; kept on the device),
the layer makes three sounds in code, sharing the stethoscope's context:
- **A paper punch** for each card the replay or the Live Lab punches, at most one per 120 ms.
- **A relay click** on Approve, and a lower one on Undo.
- **A motor running down** when the replay reaches a power-cut card.

**Size.** The cue code is 1.1 KB compressed.

## The machine passport

**The page.** `/machine/<id>/passport` is one A5 page per machine, to print and tape on the machine
(`@page passport { size: A5 }`; the app's header, setup bar, bottom nav and dock are not printed).
It holds:
- the nameplate, shed and place
- the motor, the drive-end and non-drive-end bearings, and the outer-race tone at the measured speed
- the fortnight's 56 cards in miniature, every channel's holes
- where the machine stands now, the forecast (P10, P50, P90) and the recommended window
- the repairs sealed on this device
- the decision log's last seal and whether the chain verifies
- a QR code to the machine's case file under the same setup

**Language and labels.** It prints in the owner's language, with "Demo data" as everywhere else.
**Print** calls `window.print()`; no PDF library.

**Checks.** `npm run check:passport` (and `e2e/passport.spec.ts`) checks:
- it prints on one page of 148 × 210 mm, in English and Hindi, for the hero, a pump and another
  kind of shed
- the QR's address opens the same machine and setup
