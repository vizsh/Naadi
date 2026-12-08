# 32 · Try it for real: scenarios anyone can make

Everything in the demo shed is synthetic. These ideas let a judge, or anyone, make a real fault
happen, watch NAADI detect it, and leave with proof (a report and a video), using things they
already have. Each one uses code that exists: the Live Lab (learn normal, punch cards), *Your
data* (`/analyse`, the whole pipeline on a recording), the rulebook's sounds, and the sealed log.

## 1 · Fault recipes for a table fan

A short list of faults anyone can make on a desk or pedestal fan, each with what NAADI should see:

| Recipe | What it is | What NAADI should report |
|---|---|---|
| A coin taped to one blade | Unbalance | A rise at 1× the blade's speed; cause ranked as unbalance |
| A strip of paper touching the blades | A rub, an impact every pass | Impulsive (kurtosis up), a tone at the blade-pass rate |
| The base screw loosened half a turn | Looseness | 1×, 2× and 3× harmonics rise together |
| Fan speed 1 → 3 | Not a fault: a new operating point | A shift NAADI should treat as a new regime, not an alarm |

The Lab walks through it: learn normal for 20 s, make the change, and see the score cross its line
and the card punch. Then it says which recipe it thinks you did, before you tell it. A judge who
tapes a coin on a fan and sees "unbalance" has tested the product, not watched a demo of it.

## 2 · Speaker to microphone: two devices, any fault

The rulebook already synthesises ten faults' sounds. Play one from a laptop's speaker (`/rulebook`,
**Hear it**, or a new **Play as a test signal** that loops it), hold a phone running the Lab next
to it, teach the Lab the healthy sound first, then switch to the faulty one. NAADI should punch the
card and name the fault from what the phone heard. It works with any two devices and needs no
machine at all.

## 3 · A blind test

`/challenge` draws a hidden scenario (shed, fault, onset card, wear rate, seed) and gives the judge
only the recordings: a folder of WAVs, one per card, downloadable. They run *Your data* on it (or
any tool of their own), commit to an answer, and then the app reveals the truth and scores both:
the fault named, the card it was caught on, the forecast against the real failure. NAADI can't
have peeked, because the scenario was drawn after the judge pressed **Start**. Scored runs are
sealed onto a chain like the decision log.

## 4 · Real bearing data, one click

A small bundled slice of a public run-to-failure set (NASA IMS bearing 1, a few dozen files,
downsampled) runs through *Your data* with one button. The page shows when NAADI raised its alarm
against when the bearing actually failed. This answers "does it work on real data?" with real data
(docs/07 lists this as still to do).

## 5 · Your test, as a video and a report

While a Lab or *Your data* run is going, the browser records it (canvas and screen capture, with
`MediaRecorder`, nothing uploaded): the spectrum, the score crossing its line, the card punching,
the cause NAADI named. At the end:
- **a video** (WebM) of the user's own test, 30–60 s, captions added from what happened;
- **a one-page report** (like the passport): the recipe, the learned normal, the card that punched,
  the evidence, the cause, a QR code back to the sealed session.

The judge leaves with their own proof, not ours.

## 6 · The phone's accelerometer on a real machine

The Lab already reads device motion on phones. A washing machine on spin, a ceiling fan's mount, a
car's engine at idle: lay the phone on it, learn normal, and change the load (an unbalanced spin,
the AC compressor kicking in). Vibration, not just sound, and a closer match to the clip-on kit.

## 7 · Two phones, one floor

One phone on the machine as the sensor, a second device as the shed screen (pairing exists,
[docs/18](18-devices-and-api.md)). The screen follows live, and the owner approves from the phone
([docs/30](30-two-screens.md)). A step-by-step "set up your own floor" guide turns this into a
five-minute test with two devices.

## Order of work

1 and 2 first: no hardware, five minutes, and they test the real pipeline. 5 next, because it
turns every test into something shareable. 3 and 4 answer the credibility question. 6 and 7 are
small on top of what exists.
