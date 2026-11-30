// A simulated NAADI device: streams a bearing's run to failure through the same API a phone or an
// ESP32 uses. The data is SYNTHETIC: eight channel scores per card from a simple wear model
// (healthy, then an exponential rise after a random onset, envelope first, temperature last).
//
//   node scripts/device-sim.mjs "<pairing link>"          follow it on the floor that showed the link
//   node scripts/device-sim.mjs --base http://localhost:3001   pair a new device and print its code
//
// Options: --every <ms> between cards (default 2000), --cards <n> (default 120).
const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const link = args.find((a) => /^https?:\/\/.*[?&]pair=/.test(a));
const every = Number(opt('every', 2000)), total = Number(opt('cards', 120));

let base, id, key;
if (link) {
  const u = new URL(link);
  base = u.origin;
  [id, key] = (u.searchParams.get('pair') ?? '').split('.');
} else {
  base = opt('base', 'http://localhost:3000');
  const res = await fetch(`${base}/api/v1/devices`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Simulated device', kind: 'device' }) });
  if (!res.ok) { console.error(`pairing failed: ${res.status} ${await res.text()}`); process.exit(1); }
  const out = await res.json();
  ({ id } = out.device); key = out.key;
  console.log(`paired a new device ${id} (storage: ${out.storage}); its cards: ${base}/api/v1/devices/${id}/cards`);
}
if (!id || !key) { console.error('expected a pairing link like http://host/lab?pair=<id>.<key>'); process.exit(1); }

// the wear model: which channel leaves normal first, and how far each lags
const ORDER = [6, 1, 5, 4, 3, 0, 2, 7]; // Tonality(envelope-like), Impulse, High, Mid, Low-mid, Level, Low, Brightness
let seed = 20261130;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const onset = Math.round(total * (0.3 + 0.15 * rnd()));
const threshold = 9.4;

function card(seq) {
  const t = seq - onset;
  const wear = t > 0 ? Math.exp(t / (total * 0.16)) - 1 : 0;
  const z = Array.from({ length: 8 }, () => Math.abs(gauss()) * 0.9);
  ORDER.forEach((ch, rank) => { z[ch] += wear * Math.max(0, 1 - rank * 0.12) * (t > rank * 3 ? 1 : 0); });
  const holes = z.map((v) => v > 2.5);
  const d = Math.round((4 + z.reduce((a, b) => a + b * b, 0) * 0.35) * 100) / 100;
  const n = holes.filter(Boolean).length;
  const state = d > threshold * 2.2 || n >= 4 ? 'act' : d > threshold || n >= 2 ? 'watch' : 'normal';
  return { seq, at: Date.now(), holes, state, d };
}

console.log(`streaming ${total} synthetic cards to ${base}, one every ${every} ms; wear begins at card ${onset}`);
for (let seq = 1; seq <= total; seq++) {
  const c = card(seq);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(`${base}/api/v1/ingest`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ device: id, threshold, cards: [c] }),
      });
      if (res.status === 401) { console.error('the server does not know this pairing (it may have restarted)'); process.exit(1); }
      if (res.ok) break;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    } catch { await new Promise((r) => setTimeout(r, 1000 * (attempt + 1))); }
  }
  process.stdout.write(`card ${String(seq).padStart(3)} · ${c.state.padEnd(6)} · d ${c.d.toFixed(1).padStart(5)} · holes ${c.holes.map((h) => (h ? '●' : '·')).join('')}\n`);
  if (seq < total) await new Promise((r) => setTimeout(r, every));
}
