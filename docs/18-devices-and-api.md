# 18 · Devices and the API

NAADI's data path from a second device: a phone at the machine (or an ESP32, a logger, the simulator) sends its cards to the server, and every shed screen that paired with it sees them arrive live. The full description is in [`public/openapi.json`](../public/openapi.json), served at `/openapi.json`.

## What travels, and what does not

A device computes NAADI's eight channel scores on the edge and punches its own cards. Only the card travels, about 60 bytes:

| Field | Meaning |
|---|---|
| `seq` | Rises with every card from this device. A card at or below the last one held is skipped, so a device can resend safely after a lost reply |
| `at` | When it was punched (ms since epoch) |
| `holes` | Eight booleans: Level, Impulse, Low, Low-mid, Mid, High, Tonality, Brightness |
| `state` | `normal`, `watch` or `act` |
| `d` | The card's mean distance from the learned normal |
| `features` | Optional: the eight channel scores |

Audio and raw vibration never leave the device.

## Pairing a phone

1. On the floor, **Pair a phone** asks the server for a device (`POST /api/v1/devices`). The server returns an 8-character pairing code and a key, once; it stores only the key's SHA-256.
2. The floor shows a QR code for `/lab?pair=<code>.<key>`. The phone that scans it opens the Live Lab, already paired.
3. On the phone, the owner starts the microphone, holds it to the machine and teaches it normal. Every card after that is posted to `POST /api/v1/ingest` with the key. If the connection drops, cards wait on the phone and are sent when it returns.
4. The floor follows the device over Server-Sent Events (`GET /api/v1/stream`), or by polling `GET /api/v1/devices/{id}/cards` every 2 s if a stream cannot be held. The phone becomes the floor's live machine: a row under the card record, a fan in the 3D shed, a readout and the header's *Live · paired phone* chip.

Anyone with the pairing code can read the device's cards (that is how a screen follows a phone); only the holder of the key can send them.

## The phone drives the screen

The paired phone can also send commands to the screen (`POST /api/v1/devices/{id}/control`, with the
same key): show a machine, move the camera, put the stethoscope on or take it off, approve the
repair or undo it. The screen picks them up as `control` events on its stream, or by polling
`GET /api/v1/devices/{id}/control?since=` when it cannot hold one. It acts on each command once
(the seqs it has seen are kept for the browser session) and only within 30 s of it being sent, and
a stream or a poll starts from the newest command already held, so a reload never replays an old
approval. The phone changes nothing on the screen directly: the screen does it, and seals an
approval or undo into its own decision log with `by: { name, device }` (see [docs/30](30-two-screens.md)).

Reading commands needs only the pairing code, like reading cards; sending needs the key.

## Limits and checks

| Check | Answer |
|---|---|
| Unknown device or wrong key | `401`, the same for both, so ids cannot be probed |
| More than 50 cards in a post, a malformed card, a time in the future | `400`, naming the card and the field |
| Body over 64 kB | `413` |
| More than 20 posts in 10 s from one device | `429` with `Retry-After` |
| More than 30 commands in 10 s from one device; an unknown command, a missing or malformed `arg` | `429` with `Retry-After`; `400` |
| Commands kept per device | the newest 50 |
| Cards kept per device | the newest 500 (about 17 minutes at a card every 2 s, or 125 days at a card every 6 h) |
| A device untouched for 7 days | forgotten |

## Where cards are kept

`GET /api/health` reports the mode:

- **memory** (default): the server process's memory. Right for `npm run dev` and `next start` on one machine; cards are lost on restart. On serverless hosting, separate instances do not share memory, so a phone and a screen may not meet.
- **upstash**: set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (see `.env.example`) and every instance reads the same Redis over its REST API. The stream reads the store once a second, so it behaves the same in both modes.

## Without a phone: the simulator

```bash
# stream a synthetic run to failure into a pairing made on the floor
npm run sim -- "http://localhost:3000/lab?pair=<code>.<key>"
# or pair a new device and stream into it
npm run sim -- --base http://localhost:3000 --every 1000 --cards 120
```

The simulator's cards are **synthetic**: eight channel scores from a simple wear model (healthy, then an exponential rise after a random onset, the envelope-like channels first). It uses the same API, key and limits as a real device. Copy the pairing link from the floor's *Open the phone's page here*.

## Trying it on a phone

The phone must reach the server. On a PC, run `npm run dev -- -H 0.0.0.0 -p 3001`, open the floor at `http://<the PC's address>:3001/floor` (not `localhost`, or the QR code points the phone at itself), and scan from a phone on the same Wi-Fi. A browser allows the microphone only on `localhost` or HTTPS, so on a plain-HTTP LAN address use the synthesised fan, or use the deployed HTTPS site.
