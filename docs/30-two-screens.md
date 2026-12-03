# 30 · Two screens

A shed has a laptop on the owner's desk and a phone in the owner's hand. Once the phone is paired
(the floor's **Pair a phone**, [docs/18](18-devices-and-api.md)) it sends its cards to the laptop,
and now it can also drive the laptop: from the Live Lab's **Drive the shed screen** panel.

| On the phone | On the laptop |
|---|---|
| Show a machine | selects it and opens the floor |
| Camera: shed, looms, utilities | opens the floor and moves the camera there once the shed is ready |
| Stethoscope: listen, stop | puts the stethoscope on (and opens the floor) or takes it off |
| Approve repair | approves, sealed into the laptop's decision log with the phone named |
| Undo | undoes, sealed the same way |

A line at the foot of the laptop's screen says what it did and from where ("Approved from Paired
phone k7m2q9xa. Sealed in this screen's decision log.") and goes after 8 s; the log keeps the record.

## Who decides

The phone only asks. The laptop computes the window and the expected cost from its own model and
scenario, and seals those, as it does for a click on its own Approve. The phone's panel shows the
window and cost as the phone works them out, and says that the screen seals its own. The entry
carries `by: { name, device }`, the paired device's name and code, and the seal covers it:
SHA-256 over `[prev, at, decision, window, expected, powerCut, partInStock, shed, machine]` with
`[by.name, by.device]` appended when present. Entries without `by` seal exactly as before, so
every older log still verifies (`npm run test:ledger` checks both).

The log says which device asked, not which person: pairing proves the phone holds the key, not
who is holding the phone.

## Undo from either side

The laptop's own Undo and the phone's Undo are the same action: each seals an "Undone" entry. An
approval asked for twice changes nothing and says so.

## Never a stale approval

- A command older than 30 s when it reaches the laptop is dropped.
- Each command is acted on once; the laptop keeps the seqs it has seen for the browser session.
- A stream, or the first poll, starts from the newest command already held: a reload, a reconnect
  or a laptop that pairs later never replays an approval sent before.

## The channel

`POST /api/v1/devices/{id}/control` with the pairing key; `{ "type": "approve" }` or
`{ "type": "select", "arg": "L03" }`. 30 commands per 10 s per device; the newest 50 kept, in
memory or Upstash (`naadi:ctl:{id}`, with an `INCR` counter so two instances never hand out the
same seq). The laptop reads them as `control` events on `GET /api/v1/stream`, or polls
`GET /api/v1/devices/{id}/control?since=` every 2 s when the stream fails. See
[`public/openapi.json`](../public/openapi.json).

## A bug found on the way

The pairing link (`/lab?pair=…`) had stopped pairing: the Lab is loaded on demand, and the setup
bar rewrote the address before the Lab could read the code. The code is now kept by
`lib/pair/code.ts`, which the app shell loads first.

## Checks

`e2e/two-screens.spec.ts`, with two browser contexts (a 1440 px laptop and a 375 px phone):

1. The phone taps Approve; the laptop's log shows an Approved entry naming the phone, its seal,
   and "Chain verified"; the stored entry has `by`. The phone undoes; the laptop approves itself;
   a reload replays nothing.
2. The same with the laptop's stream refused (503): it polls, and the approval is sealed. The
   phone's "show a machine" takes the laptop to the floor.
3. The channel: no key or a wrong key is 401; an unknown command, a missing or malformed `arg` is
   400; the 31st command in 10 s is 429.
