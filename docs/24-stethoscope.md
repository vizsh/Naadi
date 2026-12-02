# 24 · नाडी परीक्षा: the stethoscope

*Nadi pariksha* is reading the pulse by touch, and NAADI is named after it. On the shed floor,
**नाडी परीक्षा · Listen** puts a stethoscope on the shed: every machine sounds from its place on the
floor, and you rest the chest-piece on one to hear it alone.

## What you hear, and why it is honest

- **Where each sound comes from.** Each machine is a voice at its centre in the 3D shed
  (`ShedEngine.positionOf`). The listener stands at the camera and faces where it looks
  (`cameraPose`), so orbiting the shed swings a machine between your ears.
  - Panning is HRTF on a desktop, and equal-power on phones and the light quality tier.
- **Resting on a machine.** Hold the chest-piece still for 400 ms on a machine and the others step
  back 24 dB. On the hero (Loom 03, or the setup's hero) the drive-end bearing is the hot spot:
  within 70 px of it the knock plays at full strength; elsewhere on the machine it is 12 dB quieter.
- **What plays is the model's.**
  - **The knock:** short rings of the housing near 3.2 kHz, one per impact, repeating at the fault's
    rate from the bearing's own geometry at the shed's speed (`faultRate` in `synth.ts`: BPFO, BPFI,
    1× or 2×). For powerloom Loom 03 that is 85.8 Hz at 1,436 rpm.
  - **Why not the 85.8 Hz tone itself:** a phone speaker cannot play it, and this is what a damaged
    bearing really sounds like.
  - **Loudness:** the knock's level is the model's severity at the replayed card (`severityAt`), so
    scrubbing the replay makes it rise out of the hum card by card.
  - **Off cards:** machines that are off on the card are silent, and a power-cut card silences the
    shed.
  - **Labelled on screen:** every caption carries "Synthesised from the model".
- **Demodulate** silences the hums and leaves the knocks, which is what envelope analysis does.
- **Slow ×20** spaces the knocks twenty times further apart, each ringing at the same pitch, so
  86 a second becomes about 4: a clear *khat … khat*. Labelled "slowed ×20, pitch kept".
- **Two moments on the record.** While listening, the replay bar marks two cards:
  - **NAADI heard it here:** the change alarm, card 24 in the default fortnight.
  - **Sunita heard it here:** the worker's voice note, card 56 (`NOTE_K`, counted from zero, is
    55), shown in her words, "खट-खट आवाज येतोय", with the translation.

  The worker and the note come from the setup (`workerNote()`), so the flour mill names Ramesh P.

## Without sound, without a mouse, without WebGL

- **A trace and a caption.** An ink trace beside the chest-piece draws the envelope of what is
  playing: one 43 ms window at full speed (three or four knocks), and a rolling two seconds when
  slowed. A caption says what is playing and where, and it is a polite live region.
- **Keyboard.**
  - Tab onto the listening shed.
  - The arrow keys pick a machine, Enter rests on it.
  - D demodulates, S slows, M mutes, Esc stops.
- **Touch.** The chest-piece starts in the shed and is dragged with a thumb (a 44 px hit area
  around it); dragging elsewhere still orbits the shed.
- **No WebGL.** The machine buttons in the panel rest on a machine directly, with voices placed
  from the floor plan.

## Sound rules

- **No sound without a gesture.** The AudioContext is made by the Listen press, and only one
  exists in the app (`src/lib/audio/context.ts`).
- **Mute** holds the master gain at zero and suspends the context.
- **Stopping.** A hidden page suspends it, and leaving the floor or pressing Stop releases it.
- **A check for tests.** `<html data-audio>` mirrors the context's state, so a test can check it:
  `e2e/stethoscope.spec.ts` shows it suspended within one tick of Mute, and after Stop.

## Checks

- `npm run test:stethoscope` measures the knocks in the rendered samples, for every kind of shed:
  - the interval is 1/BPFO and 1/BPFI within 1%, and ×20 when slowed
  - a loop's seam keeps the spacing
  - the ring keeps its pitch when slowed
- `e2e/stethoscope.spec.ts`:
  - no sound before Listen
  - the keyboard path
  - mute and stop
  - on a 375 px touch screen the chest-piece is dragged and rests on a machine
- The tour's `listen` scene rests on the hero's bearing, slowed, for two seconds. Its caption is
  text only, with no recorded voice.
- Frame rate: the twin's own readout at 375 px, light quality, headless, is 60 fps before and while
  listening. It has not yet been measured on a real phone.
