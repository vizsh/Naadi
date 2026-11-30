// Generate once, serve free: asks the Lyzr agents for every fixed text NAADI shows and saves the
// results in src/data/lyzr/, committed with the app. The live demo then shows them with no call,
// no key and no signal. Every result passes the same number check the live routes use.
//
//   npm run lyzr:prebake -- --dry            count the calls, call nothing
//   npm run lyzr:prebake -- --only notes      notes | translate | answers (default: all three)
//   npm run lyzr:prebake -- --limit 10        stop after 10 calls (measure the cost in Studio first)
//
// Reads LYZR_API_KEY and the agent ids from .env.local. Re-running skips what is already saved.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// .env.local first, before the modules read the environment
const root = join(__dirname, '..');
const envFile = join(root, '.env.local');
if (existsSync(envFile)) for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
// the generate-once run has its own budget, separate from the server's daily cap
process.env.LYZR_DAILY_CAP = process.env.LYZR_PREBAKE_CAP || '400';

async function main() {
const { lyzrChat, lyzrReady } = await import('../src/lib/ai/lyzr');
const { noteMessage, noteKey, translateMessage, askMessage, answerKey, SUGGESTED } = await import('../src/lib/ai/prompts');
const { checkAgainst } = await import('../src/lib/ai/grounding');
const { checkNumbers, ownerFacts } = await import('../src/lib/agents/facts');
const { getModel } = await import('../src/lib/model');
const { DEFAULT_SETUP, heroName, setActiveSetup, setupKey, setupToQuery } = await import('../src/lib/model/setup');
const { allProcedureStrings, sid } = await import('../src/lib/ai/strings');
const { contextText, machinePassage, retrieve } = await import('../src/lib/ai/corpus');

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;
const dir = join(root, 'src', 'data', 'lyzr') + '/';
const load = (f: string) => JSON.parse(readFileSync(dir + f, 'utf8') || '{}');
const save = (f: string, v: unknown) => writeFileSync(dir + f, JSON.stringify(v, null, 1) + '\n');
let calls = 0, saved = 0, refused = 0;
const at = new Date().toISOString();
const budget = () => calls < limit;

setActiveSetup(DEFAULT_SETUP);
const sKey = setupKey(DEFAULT_SETUP);
const model = getModel();
const LANGS = ['en', 'hi', 'mr'] as const;

// ------------------------------------------------------------------ owner's notes (72)
if (!only || only === 'notes') {
  const notes = load('notes.json') as Record<string, { text: string; at: string }>;
  for (const lang of LANGS) for (const powerCut of [true, false]) for (const partInStock of [true, false]) for (const useNote of [true, false]) for (const decision of ['open', 'approved', 'snoozed'] as const) {
    const input = { lang, scenario: { powerCut, partInStock }, useNote, decision };
    const k = noteKey(sKey, input);
    if (notes[k] || !budget()) continue;
    calls++;
    if (dry) continue;
    const facts = ownerFacts(model, input);
    try {
      const { text } = await lyzrChat('note', noteMessage(lang, facts));
      if (checkNumbers(text, facts).ok) { notes[k] = { text, at }; saved++; } else { refused++; console.log('  refused (number not in facts):', k); }
    } catch (e) { console.log('  failed:', k, (e as Error).message); }
    save('notes.json', notes);
  }
  console.log(`notes: ${Object.keys(notes).length} saved in total`);
}

// ------------------------------------------------------------------ repair steps in Hindi and Marathi
if (!only || only === 'translate') {
  const table = load('procedures.json') as Record<string, Record<string, string>>;
  const strings = [...allProcedureStrings()];
  for (const lang of ['hi', 'mr'] as const) {
    table[lang] ??= {};
    const todo = strings.filter((s) => !table[lang][sid(s)]);
    for (let i = 0; i < todo.length && budget(); i += 24) {
      const batch = todo.slice(i, i + 24);
      calls++;
      if (dry) continue;
      try {
        const { text } = await lyzrChat('translate', translateMessage(lang, Object.fromEntries(batch.map((s) => [sid(s), s]))), { timeoutMs: 60_000 });
        const a = text.indexOf('{'), b = text.lastIndexOf('}');
        const got = a >= 0 && b > a ? JSON.parse(text.slice(a, b + 1)) as Record<string, unknown> : {};
        for (const s of batch) {
          const t = got[sid(s)];
          if (typeof t === 'string' && t.trim() && checkAgainst(t, s).ok) { table[lang][sid(s)] = t.trim(); saved++; } else refused++;
        }
      } catch (e) { console.log(`  failed: ${lang} batch ${i / 24 + 1}`, (e as Error).message); }
      save('procedures.json', table);
    }
    console.log(`translate ${lang}: ${Object.keys(table[lang]).length} of ${strings.length} strings`);
  }
}

// ------------------------------------------------------------------ suggested questions
if (!only || only === 'answers') {
  const answers = load('answers.json') as Record<string, { text: string; at: string }>;
  const facts = machinePassage(setupToQuery(DEFAULT_SETUP));
  const qs = [...SUGGESTED.case(heroName()), ...SUGGESTED.repair('')];
  for (const lang of LANGS) for (const q of qs) {
    const k = answerKey(sKey, lang, q);
    if (answers[k] || !budget()) continue;
    calls++;
    if (dry) continue;
    const ctx = contextText(retrieve(q, facts));
    try {
      const { text } = await lyzrChat('ask', askMessage(lang, q, ctx));
      if (checkAgainst(text, ctx).ok) { answers[k] = { text, at }; saved++; } else { refused++; console.log('  refused (number not in context):', k); }
    } catch (e) { console.log('  failed:', k, (e as Error).message); }
    save('answers.json', answers);
  }
  console.log(`answers: ${Object.keys(answers).length} saved in total`);
}

if (dry) console.log(`\ndry run: ${calls} calls would be made (Lyzr ready: note ${lyzrReady('note')}, translate ${lyzrReady('translate')}, ask ${lyzrReady('ask')})`);
else console.log(`\n${calls} calls, ${saved} saved, ${refused} refused by the number check`);
}

main().catch((e) => { console.error(e); process.exit(1); });
