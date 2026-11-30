# 17 · Build brief: what a judge would find, and what to build next

This brief turns one request into a working prompt and records the plan it produced. The request: plan more features that keep NAADI relevant to its use case and make it stronger, with interactive, visually striking pieces that hold a judge's attention and demonstrate the product. Take inspiration from KarKhana AI (`vizsh/KarKhana-Build2036`), a close sibling project. Imagine the repository inspected by a judge and by an automated code reviewer, list the flaws they would find in the backend and the features, and plan against them. Priority: functionality first, with excellent, realistic presentation. No AI slop, no overlapping, no broken layouts.

## 1. The prompt

> You are extending NAADI, a predictive-maintenance web app for small Indian sheds (Next.js 16, React 19, three.js, zustand; design system in DESIGN.md: point paper, punched-card chains, ink, amber and vermilion only for watch and act). Every number on screen is computed by `src/lib/model`; every synthetic value is labelled synthetic; nothing claims a pilot, customer or field result.
>
> **Goal:** close the gaps a judge and an automated reviewer would find, and add a few features a judge remembers, without breaking the product's honesty or its design language.
>
> **Build, in this order:**
>
> 1. **Engineering hygiene a reviewer checks first.** CI on GitHub Actions (typecheck, lint, the model and data checks, the build), `.env.example` with every variable the app reads, a `/api/health` route that reports storage mode and integrations, and an OpenAPI description of every route.
> 2. **A real data path, from a second device.** A versioned API (`/api/v1`) that accepts cards from a device, keeps them, and streams them to any open floor:
>    - `POST /api/v1/devices` pairs a device and returns a key once (only its hash is stored).
>    - `POST /api/v1/ingest` takes cards (eight channel features, holes, distance, state, time) with that key, validated and size- and rate-limited.
>    - `GET /api/v1/stream` is Server-Sent Events for a pairing's cards; `GET /api/v1/devices/{id}/cards` is the same as JSON for polling.
>    - Storage is in memory by default, or Upstash Redis over REST when its variables are set; the UI and `/api/health` say which.
>    - On the floor, **Pair a phone** shows a QR code. The phone opens the Live Lab already paired, learns its machine's normal on the device and sends every card it punches. The floor shows the phone's chain arriving live, labelled as a paired phone. Audio never leaves the phone; only the eight numbers per card do.
>    - `scripts/device-sim.mjs` streams a run-to-failure from the command line through the same API, as an ESP32 would.
> 3. **The envelope waterfall in 3D.** On the case file, every scored card's envelope spectrum stacked into a terrain drawn in ink on point paper, oldest at the back. The fault family's ridge rises out of the floor card by card. It follows the case file's replay, marks the fault-frequency lines, and has a 2D fallback without WebGL.
> 4. **It demonstrates itself.** *Watch it run* (and `/?tour=1`) drives the real app: it moves a visible cursor, scrolls, presses the real buttons and captions each step. It goes from the landing page to the floor, to the case file and its waterfall, to the agents and the owner's approval, then to the cluster. Any key or click hands control back. It respects reduced motion (captions only, no flight).
> 5. **A ledger the owner can trust.** Every approval and *Not now* is appended to a hash chain (SHA-256 over the previous entry). The decision log shows each entry's short hash and whether the chain verifies, checked in the browser with Web Crypto.
>
> **Constraints:**
> - Keep the deterministic model as the single source of numbers.
> - No invented claims. Every piece that is simulated says so where it appears.
> - Layouts must hold from 360 px to 1920 px wide with nothing overlapping. Verify each new surface at desktop and phone width in the browser before committing.
> - Keep the README, docs and roadmap current.

## 2. What a judge and an automated reviewer would find today

| Area | Finding | Severity | This brief |
|---|---|---|---|
| Backend | One API route (`/api/narrate`). No ingest path, no storage, no device story: "a front-end demo". | High | §1.2 |
| Data | Every reading is synthetic; the model has not been scored on public recordings (NASA IMS, CWRU). | High | Next (needs the datasets downloaded) |
| Repository | No CI, no `.env.example`, no health route, no API description. | Medium | §1.1 |
| Approvals | The owner's approval is enforced only in the browser; anyone can press it. | Medium | §1.5 records it tamper-evidently. Server-side roles are next |
| Demonstration | A judge must know where to click; nothing runs itself. | Medium | §1.4 |
| Hardware | No firmware or device protocol. | Medium | §1.2 defines the protocol and a simulator; firmware is next |
| Narrator | Built and checked without a key; never run live. | Low | Unchanged; stated in the README |
| Tests | Model, data and setup checks exist but are not run on every push. | Low | §1.1 |

## 3. What to take from KarKhana AI

KarKhana is the same author's predictive-maintenance prototype for a CNC job shop. What carries over, adapted to NAADI's shed and language:

- **A data path a judge can watch:** a device key, an ingest API and a simulator that streams a failure through it. NAADI's version pairs a phone by QR, because the phone is NAADI's zero-cost first sensor.
- **A self-running tour** that drives the real app, not a video.
- **A 3D spectral waterfall**, here in ink on point paper rather than a lit terrain.
- **Provenance and a tamper-evident record**, here a hash-chained decision log.
- **Repository hygiene:** CI, `.env.example`, `/api/health`, OpenAPI.

Left out on purpose: KarKhana's solar, OEE, carbon and energy screens. They are good features but a different product; NAADI stays on one question (which machine, why, when, what it costs, and the owner decides).

## 4. Next, after this brief

- Score the forecast and the diagnosis on NASA IMS and CWRU recordings (download needed), and show the rows on `/model`.
- Server-side roles: the owner's PIN gates approval on the server, not only in the browser.
- ESP32 firmware posting to `/api/v1/ingest`, with the same eight feature definitions.
- WhatsApp Business delivery of the drafts once the owner approves.

## 5. Status

Built (30 November 2026), each checked in the browser at 1440 px and 375 px:

| Brief | Built | Checked |
|---|---|---|
| §1.1 hygiene | `.github/workflows/ci.yml`, `.env.example`, `/api/health`, `public/openapi.json`, [docs/18](18-devices-and-api.md) | typecheck, lint, model, data, ledger and build pass locally |
| §1.2 data path | `/api/v1/devices`, `/ingest`, `/devices/{id}/cards`, `/stream`; memory or Upstash; *Pair a phone* on the floor; the paired banner in the Live Lab; `npm run sim` | a second tab, paired by the QR link, learned a synthesised fan's normal and its cards reached the floor over the stream; the simulator streamed a synthetic failure into the same pairing; a wrong key gets `401` |
| §1.3 waterfall | the case file's *Every card's spectrum, stacked*, following the replay, with cursors, hover, *Reset view* and a flat fallback | the BPFO family's ridge rises toward the front on its cursors |
| §1.4 tour | *Watch it run* on the landing page and `/?tour=1`: ten steps, a cursor, captions, any input takes over | ran end to end; it points at *Approve repair* but never presses it |
| §1.5 ledger | each decision sealed with SHA-256 over the previous seal; the log shows each seal, verifies the chain and downloads as JSON | `test:ledger` (SHA-256 against Node's, edits, removals, reorders); an amount edited in storage shows *Broken at entry 1* |

Still open from §2: scoring on public recordings, server-side roles, firmware.
