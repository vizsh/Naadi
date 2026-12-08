# 34 · Your machine, Break it, and Audience mode

Three ways to use NAADI on something other than the demo shed. Your machine runs on the real backend. Break it and Audience mode let people try NAADI hands-on.

| Page | What it does | Real or not |
|---|---|---|
| `/mine` | **Your machine.** Register any fan, motor or pump. Record it running normally a few times, then check in whenever you like. Each check-in is a card read by the full NAADI pipeline on the server. | Real. Recordings are your microphone. The cards, the change point, the forecast, the ranking and the evidence come from the same `assess()` the demo uses. |
| `/break` | **Break it yourself.** Break a small 3D fan and motor: tape a coin to a blade, back off a bolt, shim a foot, add grit, or wipe out the grease. Then press **Hear it**. | The sounds are built from each fault's textbook signature, and the page says so. The card, the ranking and the evidence are the real pipeline reading them against three healthy takes. |
| `/audience` | **Audience mode.** A projector shows a QR code and the decision. Phones in the room vote **Approve** or **Ignore**, and the vote picks which fortnight plays. A tie plays both side by side. | Real votes, stored on the server. The fortnights are the film's. |

## Your machine: the backend

### What leaves the phone

The raw audio never does. The browser reduces each recording to the numbers the pipeline reads:

- the card frames, up to 48 × 21
- the plain and envelope spectra on the 0.5 Hz grid, 2,001 bins each
- the RMS and the clipped fraction

An 8-second clip is about 36 KB of JSON. Once the server packs the spectra as Int16, it stores about 18 KB. Recording uses `getUserMedia` with echo cancellation, noise suppression and auto-gain switched off, because a phone's call processing would remove the very tones NAADI listens for.

### How a recording is never lost

1. **One upload, stored once.** Every recording carries a random id (`idem`). The server stores it once, however many times it arrives (`HSETNX` on Upstash). A retry after a dropped reply is answered `200 duplicate`, not stored twice.
2. **Retries.** The browser retries network errors, `429` and `5xx` with backoff.
3. **The outbox.** A recording that still can't be sent waits in IndexedDB. It's sent the next time the page is open and online, or when the browser comes back online.
4. **The mirror.** Every stored clip is kept in IndexedDB too, with the machine's settings. If the server has lost the machine (memory mode restarted, or the 180-day expiry), the page says so and **Restore** rebuilds it from the mirror with a new link.
5. **Backup.** Your machine can be exported as `naadi-machine/1` JSON and imported anywhere. An import is validated clip by clip, exactly like an upload.

### What the server refuses

Every refusal returns a plain sentence, and nothing half-written is stored.

| Check | Answer |
|---|---|
| Body over 4 KB (settings), 200 KB (one clip) or 4 MB (an import) | `413` |
| Not JSON, or a field missing or out of range: name 1–40 characters, rpm 60–12,000, baseline 3–8 clips, replace-at ₹2–50k | `400` |
| `idem` not 8–64 of `A–Z a–z 0–9 _ -` | `422` |
| Sample rate outside 8–192 kHz, length outside 3–30 s, FFT size not a power of two in 256–8,192 | `422` |
| Frames not 8–48 rows of 21 finite numbers; spectra not 2,001 numbers in −1,500..300 dB | `422` |
| Too quiet (RMS < 0.0008), overloaded (> 0.5 % clipped), or flat (every value the same) | `422` |
| Sample rate more than 15 % off the baseline's (a different phone or setting) | `409` |
| Too many requests: create 20 an hour per visitor, clips 30 a minute per machine, imports 10 an hour | `429` |
| Unknown machine, or the wrong key | `404` (the same answer, so ids can't be probed) |
| Storage unreachable | `503`, and the browser keeps the clip in its outbox |

Labels are cleaned of control characters and `<>`.

### Keys

A machine's key is shown once and kept in this browser. The server stores only its SHA-256 and compares in constant time (`timingSafeEqual`). A share link (`/mine#m=<id>.<key>`) carries the key in the fragment, which a browser never sends to a server. Opening the link on another phone adds the machine there, and the address bar drops the fragment.

### Reading the clips

- **Learning.** The first `baselineN` clips (3 by default) are the machine's normal. The page shows how many are still needed.
- **Watching.** After that, every check-in is a card, assessed against the baseline:
  - its holes and state, and the index (× the edge of normal)
  - the change point
  - the remaining life, p10 / p50 / p90, once wear is measurable
  - the fault ranking with its evidence
  - the frequency bands that changed
- **Warnings.** Clips shorter than 5 s, and mixed sample rates, are flagged.
- **Trimming.** The server keeps 120 clips. Past that it drops the oldest *check-in*, never a baseline clip.
- **Reset** clears the clips and relearns. **Delete** removes the machine and every clip.

### Storage

| Mode | When | Notes |
|---|---|---|
| Memory | No Upstash variables set | For one process (local, a single container). A restart forgets every machine, and the browser restores it from its mirror. |
| Upstash Redis | `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set | Keys `naadi:m:{id}`, `naadi:mc:{id}` (the clip list), `naadi:mseq:{id}`, `naadi:midem:{id}`. 180-day expiry, refreshed on every write. |

The page shows which mode it's on.

### API

`Authorization: Bearer <key>` on everything except create and import. The schemas are in [`public/openapi.json`](../public/openapi.json) (1.2.0).

| Call | Does |
|---|---|
| `POST /api/v1/machines` | Create. Returns `201` with the machine, its report and the key. |
| `GET` / `PATCH` / `DELETE /api/v1/machines/{id}` | Read the machine and its report, change the settings, delete. |
| `POST /api/v1/machines/{id}/clips` | Add one clip. `201` if new, `200` if a duplicate. |
| `DELETE /api/v1/machines/{id}/clips/{seq}` | Drop one clip. |
| `POST /api/v1/machines/{id}/reset` | Clear the clips and relearn. |
| `GET /api/v1/machines/{id}/export` | Download the `naadi-machine/1` file. |
| `POST /api/v1/machines/import` | Rebuild from a file, with a new id and key. |

`npm run test:machines` runs 50 checks against the route handlers: validation and keys, idempotent upload, learning → watching, grit → act with the outer race first and BPFO in the evidence, the sample-rate guard, patch, delete, export → import giving identical cards, trimming that keeps the baseline, reset and delete.

## Break it

- **The machine.** The 3D part is `src/lib/break/scene.ts` (three.js). Each part is a fault:

  | Part | Fault |
  |---|---|
  | blade | unbalance |
  | bolt | looseness |
  | motor foot | misalignment |
  | bearing | outer race, and dry for lubrication |

  Each fault goes from 0 to 3. A coin can be dragged onto a blade. Unbalance makes the rotor orbit, looseness rattles the base, misalignment yaws the motor, and the bearing housing takes the card's colour.
- **The sound.** `mixSound()` (`src/lib/break/mix.ts`) builds the mix at 1,437 rpm and 22.05 kHz. Levels aren't normalised, so more faults sound louder.
- **The listening.** `hear()` (`src/lib/break/listen.ts`) teaches NAADI the healthy machine from three takes, then reads three takes of the current state. That's how the demo machine reads its last few cards. It takes about 0.2 s.
- **Without WebGL** the 3D view is replaced by a note, and the tool rows still break the machine.

## Audience mode

- **The host.** `/audience` creates a room: a 6-character id and a host key held in sessionStorage. It shows a QR code to `/vote/{id}` and polls the tally every 1.5 s.
- **Phones.** Each phone makes a random voter id in localStorage. It can change its vote while the room is open.
- **The result.** **Close** plays the fortnight that won: with NAADI for Approve, without NAADI for Ignore, both side by side for a tie. **New round** reopens the room and clears the votes.
- **Expiry.** Rooms expire after 24 hours.
- **Storage.** It needs shared storage on a host with more than one instance (Vercel). Set the Upstash variables. In memory mode a vote reaches only the instance that served it, and the host page warns about it.
- **Tests.** `npm run test:rooms` runs 12 checks.

The Hindi and Marathi for all three pages are machine-drafted and marked `// needs native review`.
