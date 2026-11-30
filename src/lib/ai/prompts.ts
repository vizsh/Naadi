// The instructions and messages every AI provider receives, in one place, so the live routes and
// the generate-once script (scripts/lyzr-prebake.ts) ask exactly the same thing. The rules are
// also what to paste into each Lyzr agent's instructions in the Studio (docs/21); the message
// repeats the essentials briefly, so a generic agent still behaves.
import type { Lang } from '@/lib/model/core';
import type { NarrateInput, OwnerFacts } from '@/lib/agents/facts';

export const LANGUAGE: Record<Lang, string> = { en: 'English', hi: 'Hindi, in Devanagari script', mr: 'Marathi, in Devanagari script' };

export const NOTE_RULES = `You write one short note to the owner of a small factory shed in India about one machine. NAADI's deterministic tools computed the facts; your only job is the wording.

Write two or three plain sentences the owner can read on a phone: what is most likely wrong and how sure NAADI is, which repair window is recommended and its expected cost against the breakdown bill, and where the owner's decision stands.

Rules:
- Use only the facts given. Add no advice, parts, prices, dates or causes that are not in them.
- Copy every number exactly as it appears in the facts, with the same digits and the ₹ sign. Never round, convert, add or compute a number. Use the digits 0-9 even when writing Hindi or Marathi.
- Mention the rule ID once.
- No greeting, no sign-off, no lists, no markdown.`;

export const noteMessage = (lang: Lang, facts: OwnerFacts) =>
  `Language: ${LANGUAGE[lang]}\nWrite the owner's note from these facts only. Copy numbers exactly; add nothing.\n\nFacts:\n${JSON.stringify(facts, null, 2)}`;

export const TRANSLATE_RULES = `You translate maintenance instructions for a mechanic (a mistri) on an Indian shop floor from English into Hindi or Marathi.

Rules:
- Plain, spoken words a mistri uses; short sentences; Devanagari script.
- Keep unchanged: part numbers (6205-2RS), units (mm, °C, min), rupee figures, rule IDs, and these terms in Latin letters: NAADI, BPFO, BPFI, V-belt.
- Keep every number exactly as written, with the digits 0-9.
- Return only JSON: an object with the same keys as the input and the translated strings as values. No commentary.`;

export const translateMessage = (lang: Lang, strings: Record<string, string>) =>
  `Translate into ${LANGUAGE[lang]}. Return only a JSON object with the same keys.\n\n${JSON.stringify(strings, null, 1)}`;

export const ASK_RULES = `You are Ask NAADI, the help desk inside NAADI, a predictive-maintenance app for small Indian factories. You answer an owner's or mechanic's question using only the context given with it (NAADI's rulebook, procedures, glossary and the facts for this machine).

Rules:
- Answer in two to five plain sentences, in the language asked.
- Use only the context. If it does not cover the question, say: "NAADI's documents don't cover that." and suggest what in the app might help.
- Copy every number exactly from the context; never compute or invent one.
- For safety questions, always repeat the relevant safety note from the context.
- No markdown headings; a short list is fine when giving steps.`;

export const askMessage = (lang: Lang, question: string, context: string) =>
  `Answer in ${LANGUAGE[lang]}, only from the context. Copy numbers exactly.\n\nQuestion: ${question}\n\nContext:\n${context}`;

/** The key a saved note is filed under: the setup and the four switches, in a fixed order. */
export const noteKey = (setup: string, i: NarrateInput) => `${setup}|${i.lang}|${i.scenario.powerCut ? 'cut' : 'nocut'}|${i.scenario.partInStock ? 'stock' : 'nostock'}|${i.useNote ? 'note' : 'nonote'}|${i.decision}`;

/** The key a saved answer is filed under. */
export const answerKey = (setup: string, lang: Lang, question: string) => `${setup}|${lang}|${question.trim().toLowerCase()}`;

/** The questions Ask NAADI suggests on each page; the generate-once script answers these ahead. */
export const SUGGESTED: Record<'case' | 'repair', (hero: string) => string[]> = {
  case: (h) => [`Why does NAADI think ${h} has this fault?`, 'What is BPFO?', 'How long is left, and how sure is NAADI?', 'Which repair window is cheapest, and why?', 'What does a hole on a card mean?'],
  repair: () => ['What must I do before starting work?', 'Can I regrease a 2RS bearing?', 'How hot should I heat the new bearing?', 'Why pull on the inner ring?', 'How tight should the belt be?'],
};
