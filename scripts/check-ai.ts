// Checks NAADI's AI layer offline, with Lyzr's API mocked: reply parsing, configuration checks,
// the daily cap, retries, timeouts, the number check and retrieval. No key, no network, no credits.
//   npm run test:ai
let failed = 0;
const check = (name: string, ok: boolean, detail = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${detail ? `  ·  ${detail}` : ''}`); if (!ok) failed++; };

type Reply = { status: number; body: unknown; json?: boolean } | 'network' | 'timeout';
const realFetch = globalThis.fetch;
let queue: Reply[] = [];
let sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
globalThis.fetch = (async (url: string, init: RequestInit) => {
  sent.push({ url: String(url), headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) });
  const r = queue.shift() ?? { status: 200, body: { response: 'ok' } };
  if (r === 'network') throw new TypeError('fetch failed');
  if (r === 'timeout') { const e = new Error('timed out'); e.name = 'TimeoutError'; throw e; }
  const json = r.json ?? typeof r.body !== 'string';
  return new Response(json ? JSON.stringify(r.body) : String(r.body), { status: r.status, headers: { 'content-type': json ? 'application/json' : 'text/plain' } });
}) as typeof fetch;

const reset = (env: Record<string, string | undefined>) => {
  for (const k of ['LYZR_API_KEY', 'LYZR_AGENT_NOTE', 'LYZR_AGENT_TRANSLATE', 'LYZR_AGENT_ASK', 'LYZR_DAILY_CAP', 'LYZR_ENDPOINT']) delete process.env[k];
  Object.assign(process.env, env);
  delete (globalThis as { __lyzrUse?: unknown }).__lyzrUse;
  queue = []; sent = [];
};

async function main() {
  const { lyzrChat, lyzrProblems, lyzrReady, lyzrUsage, textOf, LyzrError } = await import('../src/lib/ai/lyzr');
  const { checkAgainst } = await import('../src/lib/ai/grounding');
  const { retrieve, offlineAnswer } = await import('../src/lib/ai/corpus');
  const { sid } = await import('../src/lib/ai/strings');
  const ON = { LYZR_API_KEY: 'test-key', LYZR_AGENT_NOTE: 'agent_note_123', LYZR_AGENT_ASK: 'agent_ask_123' };
  const reason = async (p: Promise<unknown>) => { try { await p; return 'resolved'; } catch (e) { return e instanceof LyzrError ? e.reason : 'other'; } };

  // reply parsing
  check('reads "response"', textOf({ response: 'hello' }) === 'hello');
  check('reads a nested reply', textOf({ data: { message: 'nested' } }) === 'nested');
  check('reads plain text', textOf('plain') === 'plain');
  check('empty when no text', textOf({ status: 'ok', id: 3 }) === '');

  // configuration
  reset({});
  check('off when nothing is set', !lyzrReady('note') && lyzrProblems().length === 0);
  reset({ LYZR_API_KEY: 'k' });
  check('a key without agents is reported', lyzrProblems().some((p) => p.includes('no agent id')));
  reset({ LYZR_AGENT_ASK: 'agent_ask_123' });
  check('agents without a key are reported', lyzrProblems().some((p) => p.includes('LYZR_API_KEY is not')));
  reset({ ...ON, LYZR_DAILY_CAP: 'lots' });
  check('a bad cap is reported and defaults to 200', lyzrProblems().some((p) => p.includes('LYZR_DAILY_CAP')) && lyzrUsage().cap === 200);
  check('not configured throws, never calls', (await reason(lyzrChat('translate', 'x'))) === 'not-configured' && sent.length === 0);

  // a good call: the request shape the API expects
  reset(ON);
  queue = [{ status: 200, body: { response: 'The note.' } }];
  const r = await lyzrChat('note', 'facts');
  const s0 = sent[0];
  check('sends x-api-key, agent_id, session_id, message', s0.headers['x-api-key'] === 'test-key' && s0.body.agent_id === 'agent_note_123' && typeof s0.body.session_id === 'string' && s0.body.message === 'facts', s0.url);
  check('returns the text and one attempt', r.text === 'The note.' && r.attempts === 1);

  // failures and retries
  reset(ON); queue = [{ status: 503, body: {} }, { status: 200, body: { response: 'second time' } }];
  const r2 = await lyzrChat('note', 'x');
  check('retries once after a server error', r2.text === 'second time' && r2.attempts === 2 && sent.length === 2);
  reset(ON); queue = [{ status: 401, body: {} }];
  check('a rejected key is "auth" and not retried', (await reason(lyzrChat('note', 'x'))) === 'auth' && sent.length === 1);
  reset(ON); queue = [{ status: 429, body: {} }];
  check('rate limited is reported, not retried', (await reason(lyzrChat('note', 'x'))) === 'rate-limit' && sent.length === 1);
  reset(ON); queue = ['timeout'];
  check('a timeout is reported as "timeout"', (await reason(lyzrChat('note', 'x'))) === 'timeout');
  reset(ON); queue = ['network', 'network'];
  check('two network failures give up as "network"', (await reason(lyzrChat('note', 'x'))) === 'network' && sent.length === 2);
  reset(ON); queue = [{ status: 200, body: { status: 'done' } }];
  check('a reply without text is "empty"', (await reason(lyzrChat('note', 'x'))) === 'empty');

  // the daily cap
  reset({ ...ON, LYZR_DAILY_CAP: '2' });
  await lyzrChat('note', 'a'); await lyzrChat('note', 'b');
  check('the cap stops the third call without a request', (await reason(lyzrChat('note', 'c'))) === 'cap' && sent.length === 2);

  // grounding
  check('a number not in the source is refused', !checkAgainst('Costs ₹9,999 on Thursday', 'expected cost ₹1,280').ok);
  check('numbers in the source pass, in Devanagari digits too', checkAgainst('खर्च ₹१,२८० है', 'expected cost ₹1,280').ok);
  const hits = retrieve('Can I regrease a 2RS bearing?', null);
  check('retrieval finds the sealed-bearing passage', hits.some((p) => p.title.includes('2RS')), hits.map((p) => p.title).join(' | '));
  check('the offline answer says where it came from', /\(From /.test(offlineAnswer(hits)));
  check('string ids are stable and change with the text', sid('Take off the belt guard') === sid('Take off the belt guard') && sid('a') !== sid('b'));

  globalThis.fetch = realFetch;
  if (failed) { console.log(`\n${failed} AI check(s) failed`); process.exit(1); }
  console.log('\nall AI checks passed');
}
main().catch((e) => { console.error(e); process.exit(1); });
