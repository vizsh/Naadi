# 14 · Your data: NAADI on a real recording

<p align="center"><img src="assets/screens/analyse.png" alt="The Your data page on the synthetic outer-race run, read up to card 45: Act, reaches the replace-at level in about 44.7 hours, most likely a bearing outer-race defect; the card chain darkening from card 40; the degradation index crossing the edge of normal with a dashed forecast to the replace-at line and its P10 to P90 bracket; the envelope spectrum with BPFO and 2×BPFO standing out in red." width="100%"></p>

Everything else in the demo runs on a synthetic degradation index. **Your data** (`/analyse`) runs the whole pipeline on samples: a recording from the owner's phone, a file from a data logger, or a public run-to-failure set. It is the step from "the maths is right on our model" to "the maths reads a real signal". Nothing is uploaded: every file is read and analysed in the browser tab.

## What goes in

| Input | How it becomes cards |
|---|---|
| One audio file (WAV, MP3, M4A, OGG, FLAC, WebM) | cut into equal cards (2 s by default). A WAV is read at its own sample rate by NAADI's own reader (8/16/24/32-bit PCM or 32-bit float); other formats go through the browser's decoder |
| Many files | one card per file, in name order. Time stamps in the names (`2004.02.12.10.32.39`, `run_2026-11-27_06-00-00`) set the time axis, as in the NASA IMS set; otherwise the files are spaced evenly |
| Text files | numbers, one sample per line or in columns split by tabs, commas, semicolons or spaces; header and `#` lines skipped; the column and sample rate are set on the page |
| *No recording to hand?* | a synthetic run to failure (outer race, inner race, unbalance, or healthy throughout), labelled synthetic wherever it is shown |

Settings: how many of the first cards were healthy (the normal is learned from these alone), the shaft speed (with **Estimate from the signal**, which takes the tallest low-spectrum line between 8 and 100 Hz), the drive-end bearing (6205, 6206, 6308, the IMS rig's Rexnord ZA-2115, or any bearing by its ball count, ball and pitch diameters and contact angle), the replace-at level, and **Read up to card**, which replays what NAADI knew at any card.

## What the pipeline does

All of it is in [`src/lib/analyse`](../src/lib/analyse) and runs the same in the browser and in Node.

1. **Features per frame.** The Live Lab's 21 features (16 log-spaced band levels from 60 Hz to 8 kHz, level, crest, kurtosis, flatness, centroid) on frames of 4,096 samples, up to 48 per card. NAADI's own FFT, Blackman window.
2. **Two spectra per card.** The *plain* spectrum, where shaft tones live (1×, 2×, a looseness ladder), and the *envelope* spectrum: the 1–12 kHz band, Hilbert-demodulated, which is where bearing impacts show up as BPFO and BPFI. Both are kept on a 0.5 Hz grid to 1 kHz.
3. **A normal, without fault labels.** Mean, scale and a Ledoit–Wolf shrunk covariance of the healthy cards' frames; a Mahalanobis threshold from those frames (1.25 × the 99.5th percentile, or the χ² rule of thumb if larger).
4. **Cards.** A hole where a feature group left normal on 30% of the card's frames; act at 60% of frames over threshold, watch at 25%. The **degradation index** is √(mean distance ÷ threshold): 1 is the edge of normal, and it grows in proportion to how far the machine has moved.
5. **The change.** Page–Hinkley on the log index, standardised by the healthy cards *scored out of sample* (each half against a normal learned from the other half: in-sample scores are calmer than any later card, and that step would read as a change).
6. **The forecast.** The demo's own growth fit, curvature term and 2,000-run Monte Carlo, on the index scaled so 1 is the replace-at level: P10, P50 and P90 to replacement, in whatever unit the data is in.
7. **The causes.** Tone heights (peak over the local median floor) at 1×, 2×, BPFO, BPFI and its sidebands, a harmonic count, the 2–8 kHz band and kurtosis, on the last three cards against the healthy ones; the same evidence terms and likelihood ratios as the demo, ranked by the same Bayes over the rulebook.

The page shows the verdict, the card chain (grouped when there are more than 200 cards), the trend with the forecast bracket, the envelope spectrum with cursors, a tone table, the ranked causes with their evidence, and a JSON report to download.

## How well it reads (`npm run test:analyse`)

The synthetic runs: 60 cards of 1 s at 20 kHz, every four hours, fault from card 31, normal learned from the first 20, read up to card 45.

| Run | Change detected | Leading cause | Forecast to replace-at (P10–P90) | What happened |
|---|---|---|---|---|
| outer race | card 40 | BRG-OR-01, 78.7% | 33.3 h – 2.5 days | reached it after 2.2 days ✓ |
| inner race | card 37 | BRG-IR-01, 69.0% | 27.1 – 40.8 h | after 40.0 h ✓ |
| unbalance | card 31 | UNB-01, 53.7% | 19.0 – 28.3 h | after 24.0 h ✓ |
| healthy | none | not diagnosing | none | ✓ |

The checks also read a 24-bit stereo WAV at its own rate, numeric text with headers, and IMS-style time stamps. In the browser, a 60 s WAV and a set of 30 IMS-style text files (four columns, a fault in column 2) were read end to end: the change was caught 2 s and one card after the fault began.

What went wrong first, and what it changed:

- Scoring the healthy cards against their own normal made every run, the healthy one included, alarm at the first card after them. The baseline is now measured out of sample.
- Shaft tones were first read off the envelope spectrum, which does not carry them; unbalance was ranked as a bearing fault. They now come from the plain spectrum.
- The squared distance grew so fast that any level shift passed the replace-at level at once. The index is now its square root.
- A wrong shaft speed (1,436 rpm entered for a 1,500 rpm motor) put the cursors off the tone and ranked lubrication instead of the outer race. **Estimate from the signal** found 1,500 rpm and the ranking corrected itself. Speed matters; a deployment reads it every card (docs/15).

## Not yet

- **Not field-validated.** The checks prove the pipeline is consistent on signals built from the physics. The NASA IMS, CWRU, Paderborn and XJTU-SY sets can now be dropped onto the page; scoring them and publishing the numbers on the model card is the next step (docs/15, step 1).
- The demodulation band is fixed (1–12 kHz). A kurtogram that finds the band where impacts ring would read quieter faults.
- The speed is one number for the whole run; looms and pumps on a VFD change speed, so it should be tracked per card.
- One normal for all loads. Machines that run at several loads need a normal per regime.
- Large sets are read on the main thread a file at a time; a Web Worker would keep the page responsive on a thousand files.
