// Checks the Your machine backend (docs/34) end to end, through the real route handlers and the
// real pipeline: registration, the key, validation, idempotent uploads, the baseline, a fault
// appearing, sample-rate mismatch, deleting, reset, export and import, and the trim that must
// never drop a baseline clip. Run: npm run test:machines
import { POST as create } from '../src/app/api/v1/machines/route';
import { GET as read, PATCH as patch, DELETE as destroy } from '../src/app/api/v1/machines/[id]/route';
import { POST as addClip } from '../src/app/api/v1/machines/[id]/clips/route';
import { DELETE as dropClip } from '../src/app/api/v1/machines/[id]/clips/[seq]/route';
import { POST as reset } from '../src/app/api/v1/machines/[id]/reset/route';
import { GET as exportIt } from '../src/app/api/v1/machines/[id]/export/route';
import { POST as importIt } from '../src/app/api/v1/machines/import/route';
import { machines } from '../src/lib/server/machines';
import { toClip, newIdem } from '../src/lib/byom/clip';
import { mixSound, HEALTHY, MIX_SR } from '../src/lib/break/mix';
import { LIMITS, type ClipIn, type MachineView } from '../src/lib/byom/types';

let fails = 0, passes = 0;
const ok = (cond: unknown, what: string) => { if (cond) passes++; else { fails++; console.log('FAIL', what); } };
const U = 'http://t.test/api/v1/machines';
const req = (method: string, url: string, body?: unknown, key?: string, ip = '10.0.0.1') =>
  new Request(url, { method, headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
const P = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) });
const clip = (b: Partial<typeof HEALTHY> = {}, seed = 1, label?: string) => {
  const c = toClip(mixSound({ ...HEALTHY, ...b }, 6, seed), MIX_SR, newIdem(), label);
  if ('problem' in c) throw new Error(`clip problem ${c.problem}`);
  return c;
};

async function main() {
  // ---- registration and validation
  ok((await create(req('POST', U, { name: '', kind: 'fan' }))).status === 400, 'empty name refused');
  ok((await create(req('POST', U, { name: 'Fan', kind: 'toaster' }))).status === 400, 'unknown kind refused');
  ok((await create(req('POST', U, { name: 'Fan', kind: 'fan', rpm: 5 }))).status === 400, 'rpm out of range refused');
  ok((await create(req('POST', U, 'not json'))).status === 400, 'non-JSON refused');
  const r1 = await create(req('POST', U, { name: '  Table <fan> ', kind: 'fan', rpm: 1437 }));
  ok(r1.status === 201, 'machine created');
  const made = (await r1.json()) as MachineView & { key: string };
  const id = made.machine.id, key = made.key;
  ok(made.machine.name === 'Table fan', 'name cleaned of markup');
  ok(made.machine.baselineN === 3 && made.report.phase === 'learning' && made.report.need === 3, 'starts learning, needs 3');
  ok(!('keyHash' in made.machine), 'key hash never returned');

  // ---- the key
  ok((await read(req('GET', `${U}/${id}`), P({ id }))).status === 404, 'no key: 404');
  ok((await read(req('GET', `${U}/${id}`, undefined, 'wrong'), P({ id }))).status === 404, 'wrong key: 404');
  ok((await read(req('GET', `${U}/zzzzzzzz`, undefined, key), P({ id: 'zzzzzzzz' }))).status === 404, 'unknown id: 404');
  ok((await read(req('GET', `${U}/${id}`, undefined, key), P({ id }))).status === 200, 'right key: 200');

  // ---- clip validation
  const good = clip();
  const bad = async (c: unknown, what: string, code = 422) => ok((await addClip(req('POST', `${U}/${id}/clips`, c, key), P({ id }))).status === code, what);
  await bad({ ...good, idem: 'x' }, 'short idem refused');
  await bad({ ...good, frames: good.frames.slice(0, 3) }, 'too few frames refused');
  await bad({ ...good, frames: good.frames.map((f) => f.slice(1)) }, 'wrong feature count refused');
  await bad({ ...good, env: good.env.slice(1) }, 'short spectrum refused');
  await bad({ ...good, env: good.env.map((v, i) => (i === 5 ? Number.NaN : v)) }, 'NaN refused (sent as null)');
  await bad({ ...good, quality: { rms: 0.0001, clipped: 0 } }, 'silent clip refused');
  await bad({ ...good, quality: { rms: 0.1, clipped: 0.2 } }, 'overloaded clip refused');
  await bad({ ...good, seconds: 1 }, 'too short refused');
  await bad({ ...good, n: 1000 }, 'n not a power of two refused');
  ok(toClip(new Float32Array(MIX_SR * 6), MIX_SR, newIdem()).hasOwnProperty('problem'), 'phone refuses a silent recording before upload');
  ok((await addClip(req('POST', `${U}/${id}/clips`, 'x'.repeat(210_000), key), P({ id }))).status === 413, 'oversized body refused');

  // ---- baseline, and idempotent uploads
  const a = await addClip(req('POST', `${U}/${id}/clips`, good, key), P({ id }));
  ok(a.status === 201, 'first clip stored');
  const again = await addClip(req('POST', `${U}/${id}/clips`, good, key), P({ id }));
  const againBody = (await again.json()) as MachineView & { duplicate: boolean };
  ok(again.status === 200 && againBody.duplicate && againBody.clips.length === 1, 'retried upload stored once');
  for (const s of [2, 3]) await addClip(req('POST', `${U}/${id}/clips`, clip({}, s), key), P({ id }));
  let v = (await (await read(req('GET', `${U}/${id}`, undefined, key), P({ id }))).json()) as MachineView;
  ok(v.report.phase === 'learning' && v.report.need === 0 && v.clips.length === 3, 'baseline complete after 3');

  // ---- healthy checks stay normal, then a fault grows and is caught
  for (const s of [4, 5, 6]) v = (await (await addClip(req('POST', `${U}/${id}/clips`, clip({}, s), key), P({ id }))).json()) as MachineView;
  ok(v.report.phase === 'watching', 'watching after the baseline');
  const healthyChecks = v.report.cards.filter((c) => !c.baseline);
  ok(healthyChecks.every((c) => c.state === 'normal'), `healthy checks read normal (${healthyChecks.map((c) => c.state).join(',')})`);
  for (const [s, amt] of [[7, 1], [8, 2], [9, 3], [10, 3], [11, 3]] as const) v = (await (await addClip(req('POST', `${U}/${id}/clips`, clip({ or: amt }, s, `grit ${amt}`), key), P({ id }))).json()) as MachineView;
  const last = v.report.cards[v.report.cards.length - 1];
  ok(last.state === 'act', `bearing grit reads act (got ${last.state}, idx ${last.idx})`);
  ok(last.holes.some(Boolean), 'holes punched on the fault');
  ok(v.report.diagnosing && v.report.ranked[0]?.id === 'BRG-OR-01', `outer race ranked first (got ${v.report.ranked[0]?.id})`);
  ok(v.report.evidence.some((e) => /BPFO/.test(e.text)), 'evidence names the BPFO peak');
  ok(v.report.change !== null, 'change detected');
  ok(last.label === 'grit 3', 'label kept');

  // ---- sample rate
  const other = toClip(mixSound(HEALTHY, 6, 30).filter((_, i) => i % 2 === 0), MIX_SR / 2, newIdem()) as ClipIn;
  ok((await addClip(req('POST', `${U}/${id}/clips`, other, key), P({ id }))).status === 409, 'different sample rate refused');

  // ---- settings
  ok((await patch(req('PATCH', `${U}/${id}`, { rpm: 99999 }, key), P({ id }))).status === 400, 'bad rpm patch refused');
  ok((await patch(req('PATCH', `${U}/${id}`, {}, key), P({ id }))).status === 400, 'empty patch refused');
  const pr = (await (await patch(req('PATCH', `${U}/${id}`, { name: 'Desk fan', baselineN: 4 }, key), P({ id }))).json()) as MachineView;
  ok(pr.machine.name === 'Desk fan' && pr.report.cards.filter((c) => c.baseline).length === 4, 'patch renames and re-baselines');

  // ---- delete one clip
  const seqs = pr.clips.map((c) => c.seq);
  const dr = await dropClip(req('DELETE', `${U}/${id}/clips/${seqs[5]}`, undefined, key), P({ id, seq: String(seqs[5]) }));
  ok(dr.status === 200 && ((await dr.json()) as MachineView).clips.length === seqs.length - 1, 'clip deleted');
  ok((await dropClip(req('DELETE', `${U}/${id}/clips/999`, undefined, key), P({ id, seq: '999' }))).status === 404, 'missing clip 404');

  // ---- export, import
  const ex = await exportIt(req('GET', `${U}/${id}/export`, undefined, key), P({ id }));
  const file = await ex.json();
  ok(ex.status === 200 && file.format === 'naadi-machine/1' && file.clips.length === seqs.length - 1, 'export holds every clip');
  const im = await importIt(req('POST', `${U}/import`, file, undefined, '10.0.0.2'));
  const imported = (await im.json()) as MachineView & { key: string };
  ok(im.status === 201 && imported.machine.id !== id && imported.key && imported.key !== key, 'import makes a new id and key');
  const before = (await (await read(req('GET', `${U}/${id}`, undefined, key), P({ id }))).json()) as MachineView;
  ok(JSON.stringify(imported.report.cards.map((c) => [c.state, c.idx])) === JSON.stringify(before.report.cards.map((c) => [c.state, c.idx])), 'imported machine reads exactly the same cards');
  ok((await importIt(req('POST', `${U}/import`, { ...file, format: 'x' }, undefined, '10.0.0.2'))).status === 400, 'wrong format refused');

  // ---- trim: never a baseline clip
  const st = machines();
  const t = await st.create({ name: 'Trim', kind: 'motor', rpm: 1437, baselineN: 3, replaceAt: 10 });
  const base = clip({}, 50);
  for (let i = 0; i < LIMITS.keep + 6; i++) await st.add(t.machine, { ...base, idem: newIdem(), label: `n${i}` });
  const kept = await st.clips(t.machine.id);
  ok(kept.length === LIMITS.keep, `trimmed to ${LIMITS.keep} (got ${kept.length})`);
  ok(kept.slice(0, 3).map((c) => c.label).join() === 'n0,n1,n2', 'baseline clips survive the trim');
  ok(kept[3].label === 'n9', `oldest checks dropped first (got ${kept[3].label})`);

  // ---- reset and delete
  const rs = (await (await reset(req('POST', `${U}/${id}/reset`, undefined, key), P({ id }))).json()) as MachineView;
  ok(rs.clips.length === 0 && rs.report.phase === 'learning', 'reset clears and relearns');
  ok((await destroy(req('DELETE', `${U}/${id}`, undefined, key), P({ id }))).status === 200, 'machine deleted');
  ok((await read(req('GET', `${U}/${id}`, undefined, key), P({ id }))).status === 404, 'deleted machine is gone');

  console.log(`${passes} passed, ${fails} failed`);
  if (fails) process.exit(1);
}
main();
