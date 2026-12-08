// Checks audience mode's rooms (docs/34): open, vote, change a vote, one vote per phone, the host
// key, closing fixes the result, votes after close are refused, a new round starts clean.
import { POST as open } from '../src/app/api/v1/rooms/route';
import { GET as read } from '../src/app/api/v1/rooms/[id]/route';
import { POST as vote } from '../src/app/api/v1/rooms/[id]/vote/route';
import { POST as close } from '../src/app/api/v1/rooms/[id]/close/route';
import { POST as reopen } from '../src/app/api/v1/rooms/[id]/reopen/route';

let fails = 0, passes = 0;
const ok = (c: unknown, what: string) => { if (c) passes++; else { fails++; console.log('FAIL', what); } };
const R = (method: string, body?: unknown, key?: string, ip = '10.1.0.1') => new Request('http://t.test/x', { method, headers: { 'content-type': 'application/json', 'x-forwarded-for': ip, ...(key ? { authorization: `Bearer ${key}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
const P = (id: string) => ({ params: Promise.resolve({ id }) });
const voter = (n: number) => n.toString(16).padStart(16, 'a');

async function main() {
  const o = await open(R('POST'));
  const { room, key } = await o.json();
  ok(o.status === 201 && /^[a-z2-9]{6}$/.test(room.id) && room.open, 'room opened');
  const id = room.id;
  ok((await vote(R('POST', { voter: 'nope', choice: 'approve' }), P(id))).status === 400, 'bad voter refused');
  ok((await vote(R('POST', { voter: voter(1), choice: 'maybe' }), P(id))).status === 400, 'bad choice refused');
  ok((await vote(R('POST', { voter: voter(1), choice: 'approve' }), P('zzzzzz'))).status === 404, 'unknown room 404');
  for (let i = 1; i <= 5; i++) await vote(R('POST', { voter: voter(i), choice: i <= 3 ? 'approve' : 'ignore' }, undefined, `10.1.0.${i}`), P(id));
  await vote(R('POST', { voter: voter(1), choice: 'ignore' }), P(id)); // changes its mind
  await vote(R('POST', { voter: voter(1), choice: 'approve' }), P(id)); // and back
  const t = await (await read(new Request(`http://t.test/x?voter=${voter(4)}`), P(id))).json();
  ok(t.tally.approve === 3 && t.tally.ignore === 2 && t.tally.total === 5, `one vote per phone (got ${JSON.stringify(t.tally)})`);
  ok(t.mine === 'ignore', 'a phone sees its own vote');
  ok((await close(R('POST', undefined, 'wrong'), P(id))).status === 403, 'only the host closes');
  const c = await (await close(R('POST', undefined, key), P(id))).json();
  ok(!c.room.open && c.room.result === 'approve', 'close fixes the majority');
  ok((await vote(R('POST', { voter: voter(9), choice: 'ignore' }), P(id))).status === 409, 'no votes after close');
  const again = await (await close(R('POST', undefined, key), P(id))).json();
  ok(again.room.result === 'approve' && again.room.closedAt === c.room.closedAt, 'closing twice changes nothing');
  const ro = await (await reopen(R('POST', undefined, key), P(id))).json();
  ok(ro.room.open && ro.room.round === 2 && ro.tally.total === 0, 'new round starts clean');
  await vote(R('POST', { voter: voter(1), choice: 'approve' }), P(id));
  await vote(R('POST', { voter: voter(2), choice: 'ignore' }), P(id));
  ok((await (await close(R('POST', undefined, key), P(id))).json()).room.result === 'tie', 'a tie is a tie');
  console.log(`${passes} passed, ${fails} failed`);
  if (fails) process.exit(1);
}
main();
