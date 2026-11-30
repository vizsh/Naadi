// Checks the Lyzr connection before any real spending: reads .env.local, reports configuration
// problems, then makes one tiny call per configured agent and prints the reply, its time, and the
// fields the API returned (so the reply format is confirmed). At most three calls.
//   npm run lyzr:check
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const envFile = join(__dirname, '..', '.env.local');
if (existsSync(envFile)) for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

async function main() {
  const { LYZR_AGENTS, lyzrChat, lyzrEndpoint, lyzrProblems, lyzrReady, LyzrError } = await import('../src/lib/ai/lyzr');
  console.log(`endpoint: ${lyzrEndpoint()}`);
  const problems = lyzrProblems();
  for (const p of problems) console.log(`problem: ${p}`);
  const ready = LYZR_AGENTS.filter((a) => lyzrReady(a));
  if (!ready.length) { console.log('No agent is configured. Set LYZR_API_KEY and LYZR_AGENT_* in .env.local (docs/21).'); process.exit(problems.length ? 1 : 0); }
  let bad = 0;
  for (const a of ready) {
    try {
      const r = await lyzrChat(a, 'Connection check from NAADI. Reply with the single word OK and nothing else.', { debug: true, timeoutMs: 30_000 });
      console.log(`ok    ${a}: "${r.text.slice(0, 80)}" in ${r.ms} ms · reply fields: ${(r.keys ?? []).join(', ') || '(plain text)'}`);
    } catch (e) {
      bad++;
      console.log(`FAIL  ${a}: ${e instanceof LyzrError ? `${e.reason} ${e.message}` : String(e)}`);
    }
  }
  console.log(bad ? `\n${bad} agent(s) failed` : `\n${ready.length} agent(s) reachable. Next: npm run lyzr:prebake -- --limit 10`);
  process.exit(bad ? 1 : 0);
}
main();
