# 28 · Where the kit goes

A sensor in the wrong place makes every reading useless, and a first installer reaches for the fan
cowl, the end that is easiest to get to. `/kit` shows the right place in three ways. The case file
and the Live Lab link to it.

1. **An ink diagram.** The motor from the side, with the pulley end and the fan end marked:
   - the kit on the drive-end housing, the cast-iron bell that holds the bearing
   - an arrow pointing into the bearing
   - a vermilion cross on the fan cowl: "Not here: the fan hides the bearing"

   It works everywhere: offline, without WebGL, printed.
2. **In AR, on Android.** "View in your space (AR)" opens the motor at real size in Google's Scene
   Viewer, with the same marks.
   - **The file:** an uncompressed copy, `public/models/ar/motor-kit.glb`, from
     `scripts/blender/naadi_kit_ar.py`. It adds the bell, the cowl and the shaft stub (which the
     engine draws procedurally) to the Blender frame, then the kit, a ring round it, an arrow into
     the housing, and a cross on the cowl's end.
   - **Why uncompressed:** the shed's models are Meshopt-compressed, which Scene Viewer may not
     decode.
   - **Who downloads it:** only Scene Viewer, never the page or the shed, and it is not in the
     service worker's model list. The AR viewer needs a connection the first time; the diagram and
     the 3D guide do not.
3. **On the 3D shed.** "See it on the motor in 3D" opens the floor inspecting the hero's motor with
   **Where the kit goes** on. The same marks appear on the x-rayed motor, the kit drops into place
   (still under reduced motion), and two labels in the owner's language mark the right place and
   the wrong one. On any inspected motor the toggle sits beside Explode and कंपन. This is the guide
   for iPhone and desktop.

**Phone only.** With a phone-only setup (`kit: phone`) every view shows the phone lying flat on the
drive-end housing, held with a rubber band, microphone towards the bearing. The AR copy for this is
`motor-phone.glb`.

## A change from docs/23

The plan named `<model-viewer>`. It needs three.js ^0.183 as a peer, and the app runs 0.187, so
adding it would have meant forcing a second three.js or risking the twin. On Android, model-viewer
opens Scene Viewer through an intent. `/kit` builds that intent itself: no dependency and no 220 KB.
The cost is that there is no in-page 3D preview of the AR file; the shed's own 3D guide shows the
same thing.

## Checks

- `e2e/kit.spec.ts`:
  - the page and its diagram
  - on the Android (Pixel) project, the AR link points at the uncompressed copy; on desktop there
    is none
  - "See it on the motor in 3D" opens the shed with the guide's labels
  - nothing on the page or the shed requests `/models/ar/`
- `/kit` is in the smoke, axe and no-WebGL checks.
