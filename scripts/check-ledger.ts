// Checks the decision ledger: the in-page SHA-256 against Node's, and that the chain catches an
// edited, removed or reordered entry. Run with `npm run test:ledger`.
import { createHash } from 'node:crypto';
import { GENESIS, seal, sealRecord, sha256, verify, verifyRecords, type Sealable } from '../src/lib/ledger';

let failed = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? `  ·  ${detail}` : ''}`); if (!ok) failed++; };

const inputs = ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(1000), 'नाडी · ₹1,280 · ' + 'z'.repeat(200)];
check('SHA-256 matches node:crypto', inputs.every((s) => sha256(s) === createHash('sha256').update(s).digest('hex')), `${inputs.length} inputs, 0 to 1,000 bytes, with Devanagari`);

const sc = { powerCut: true, partInStock: true };
const raw: Sealable[] = [
  { at: '2026-11-30T09:00:00.000Z', decision: 'approved', window: 'Thu 19 Nov, 14:00–18:00', expected: '₹1,280', scenario: sc, shed: 'powerloom', machine: 'L03' },
  { at: '2026-11-30T09:01:00.000Z', decision: 'open', window: 'Thu 19 Nov, 14:00–18:00', expected: '₹1,280', scenario: sc, shed: 'powerloom', machine: 'L03' },
  { at: '2026-11-30T09:02:00.000Z', decision: 'snoozed', window: 'Sun 22 Nov, morning', expected: '₹296', scenario: { powerCut: false, partInStock: true }, shed: 'powerloom', machine: 'L03' },
];
const log: (Sealable & { hash: string; prev: string })[] = [];
for (const e of raw) log.push(seal(e, log.length ? log[log.length - 1].hash : GENESIS));

check('an untouched chain verifies', verify(log).ok && verify(log).sealed === 3);
check('an edited amount breaks it at that entry', verify([log[0], { ...log[1], expected: '₹128' }, log[2]]).brokenAt === 1);
check('a removed middle entry breaks it', verify([log[0], log[2]]).brokenAt === 1);
check('a reordered pair breaks it', verify([log[1], log[0], log[2]]).ok === false);
check('rolling off the oldest keeps it valid', verify(log.slice(1)).ok);
check('entries from before sealing are counted, not failed', (() => { const v = verify([{ ...raw[0] }, ...log]); return v.ok && v.legacy === 1 && v.sealed === 3; })());

// a decision requested from the paired phone: who asked is sealed with it
const byPhone = seal({ ...raw[0], at: '2026-11-30T09:03:00.000Z', by: { name: 'Paired phone', device: 'k7m2q9xa' } }, log[2].hash);
check('a decision from the paired phone verifies on the chain', verify([...log, byPhone]).ok && verify([...log, byPhone]).sealed === 4);
check('changing who asked breaks the seal', verify([...log, { ...byPhone, by: { name: 'Paired phone', device: 'zzzzzzzz' } }]).brokenAt === 3);
check('removing who asked breaks the seal', verify([...log, { ...byPhone, by: undefined }]).brokenAt === 3);
check('entries without `by` seal exactly as before', seal(raw[0], GENESIS).hash === sha256(JSON.stringify([GENESIS, raw[0].at, raw[0].decision, raw[0].window, raw[0].expected, true, true, 'powerloom', 'L03'])));

// repair records: any object, sealed over its canonical JSON
type Rec = { at: string; found: string; minutes: number; prev?: string; hash?: string };
const recs: Rec[] = [];
for (const [at, found, minutes] of [['2026-11-30T10:00:00Z', 'Pit or flaking on the outer race', 118], ['2026-12-02T10:00:00Z', 'Nothing visible', 64]] as const) recs.push(sealRecord<Rec>({ minutes, found, at }, recs.length ? recs[recs.length - 1].hash! : GENESIS));
check('repair records verify', verifyRecords(recs).ok && verifyRecords(recs).sealed === 2);
check('key order does not change a seal', sealRecord<Rec>({ at: 'x', found: 'y', minutes: 1 }, GENESIS).hash === sealRecord<Rec>({ minutes: 1, found: 'y', at: 'x' }, GENESIS).hash);
check('an edited repair record breaks the chain', verifyRecords([recs[0], { ...recs[1], minutes: 30 }]).brokenAt === 1);

if (failed) { console.log(`\n${failed} ledger check(s) failed`); process.exit(1); }
console.log('\nall ledger checks passed');
