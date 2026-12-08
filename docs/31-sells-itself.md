# 31 · A prototype that sells itself

The brief: NAADI will be judged without anyone there to present it. A judge opens a link, or a
README, and has a few minutes. Whatever they see has to explain the product, show it in use, prove
the impact with numbers, and look good doing it, with no one to click for them.

What exists today: the narrated film (`/?demo=1`, [docs/20](20-self-selling-film-brief.md),
[docs/22](22-landing-demo-simulator.md)) drives the real app for four minutes and ends on a
before-and-after; the landing page flies into the shed; the README now opens on a recording of the
twin. The ideas below build on that, best value first. Every number in them still comes from the
model, and anything staged is labelled.

## 1 · A real movie file, rendered from the app

A judge who never presses Play still needs to see it. Render the film itself to **MP4** (and a
30-second cut): puppeteer drives `/?demo=1` on a GPU, Chrome's screencast captures every frame (the
same pipeline as `scripts/readme-gif.mjs`), and ffmpeg muxes the Kokoro narration on top. Output:
`naadi-film.mp4` (4 min) and `naadi-30s.mp4`, linked at the top of the README and the landing page,
uploaded to the repo's release. Nothing to run, nothing to install.

## 2 · The two fortnights, side by side

One screen split down the middle, the same shed on both halves, the same 14 days playing at the
same speed. Left: no NAADI. The chain darkens unnoticed, Loom 03 stops on day 12, the floor goes
dark around it, a counter of idle weaver-hours and lost metres ticks up, the bill lands. Right:
NAADI. The same holes appear, the card turns amber, then vermilion, the owner's phone buzzes, the
repair slots into Thursday's power cut, the loom never stops. A rupee meter under each half; at the
end, the gap between them (₹21,300 against ₹1,280) slides to the centre. This is the single
strongest "before and after", and it is all replay data the app already has.

## 3 · A ghost hand that shows how to use it

The film moves the app, but a viewer can't see *what was pressed*. Add a drawn cursor (on a
phone-sized view, a fingertip) that travels to each control, presses it with a small ink ripple,
and leaves a one-line caption: "Double-click a loom to look inside." The viewer learns the product
by watching it used, which no amount of text does.

## 4 · A story with people in it

Six beats, one per character, each a real screen: the weaver hears a new knock and leaves a voice
note; NAADI hears it too (the card's envelope hole); the owner gets a WhatsApp-style message on a
drawn phone with the rupees; the owner approves at the gate; the mistri opens the bearing on the
bench and finds the spall where NAADI said; the loom runs on. Captions in English, Hindi and
Marathi. This is the existing film's chapters re-cut around people instead of pages.

## 5 · The camera as a director

Scripted camera rails through the 3D shed instead of preset jumps: a slow dolly down the aisle, a
push into Loom 03's motor, the housing dissolving to x-ray, the bearing turning in close-up with the
spall passing under the balls, the motor easing apart, the kit dropping into place. Stepped, ink-
line transitions, no glow (DESIGN.md). Each shot is a few lines of keyframes on the engine's
existing `view`, `inspect` and `explode`.

## 6 · An impact meter that stays on screen

A thin bar along the bottom through the whole film: days of warning, downtime avoided, rupees saved,
the false alarms (zero) — filling in as each chapter earns it, ending as a scorecard that can be
screenshotted. Then the pull-back: from one shed to the 24 sheds on `/cluster`, and the same meter
summed for a town.

## 7 · A 14-day time-lapse in 30 seconds

The shed alone, the fortnight compressed: day and night light across the floor, chains punching
card by card, Loom 03 starting to shake (कंपन, slowed and enlarged), its floor paint turning amber
then vermilion. A loopable piece for the landing page's first screen and for social posts.

## 8 · Kiosk mode that never stops

When the landing page sits untouched for 20 seconds, it starts the 30-second cut muted with
captions, and loops. Any touch hands control back. A judge who leaves the tab open comes back to it
running. Sound only after a gesture (the existing rule).

## 9 · "Find the failing machine": 60 seconds, hands on

For the judge who does click: nine machines, a fortnight, a timer. Listen with the stethoscope, look
at the chains, pick the one that will fail. Then NAADI shows its answer, how many days earlier it
knew, and what waiting would have cost. A minute of play teaches what NAADI does better than a page
about it.

## 10 · The phone in the hand, on screen

For the two-screens feature: a drawn phone beside the laptop view, the phone's remote filmed
tapping Approve while the laptop's log fills in and seals. Shows a judge that the second device is
real without them owning one.

## Order of work

1 and 2 first: a real video file and the side-by-side are what an unattended judge sees. Then 3 and
6, which make the film teach and score. 4, 5 and 7 lift the look. 8 to 10 are small once the rest
exists.
