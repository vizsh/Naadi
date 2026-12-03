# 29 · From a knock to a hole

`/how`, linked from the case file's "Why that frequency", walks from a bearing strike to a punched
card in eight steps. The steps are computed in the browser by NAADI's own signal processing on a
signal synthesised for this shed's bearing and speed. The page says at the top that the demo
shed's own spectra come from the model directly, not from this signal.

1. **A ball strikes the spall:** the case file's bearing section, to scale, slowed 40 times (still
   under reduced motion).
2. **A stress wave rings the housing:** one strike from `knocks()` in `synth.ts`, 5 ms of a
   decaying ring near 3.2 kHz.
3. **The sensor twitches:** 100 ms of `synth('now')`: the 100 Hz hum, the shaft, the floor noise
   and the strikes buried in them. *Hear this step.*
4. **Band-pass 1 to 12 kHz:** the analytic signal's real part from `envelopeSteps` in
   `lib/analyse/dsp.ts`. *Hear this step.*
5. **The Hilbert envelope:** from the same call. *Hear this step.*
6. **Its spectrum:** 0–400 Hz, with the peak found, e.g. 86.0 Hz for Loom 03.
7. **The peak meets the physics:** BPFO and its harmonics from the bearing's geometry at this speed
   (85.8 Hz), and `toneHeight` of the fault (36.7 dB) against the healthy motor (4.2 dB).
8. **A hole in the card:** Loom 03's card 56 from the model, with the envelope channel marked.

`envelopeSteps` is the computation `envelopeSpectrum` always did, with its band-passed signal and
envelope kept. `envelopeSpectrum` returns its spectrum, so the two cannot drift apart:
`test:analyse` passes unchanged, and `test:how` checks they are identical.

The *Hear this step* buttons play through the app's one AudioContext. `synth.ts`'s `play()` now uses
it too, so the rulebook's and simulator's sounds share the same mute and suspend.

## Checks

- `npm run test:how`, for every kind of shed:
  - the steps are `envelopeSpectrum`'s own, exactly
  - the envelope spectrum peaks at BPFO within the resolution (0.67 Hz)
  - the fault stands more than 6 dB over the healthy motor (it is about 33 dB)
- `e2e/how.spec.ts`: eight steps, the model note, the peak and BPFO on screen, three listenable
  steps.
- `/how` is in the smoke, axe and no-WebGL checks.
