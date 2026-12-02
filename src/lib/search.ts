// The command palette's matching: no search library, three ranks. A term that starts with the
// query beats a word inside a term that starts with it, which beats the query anywhere inside.
// Every word of the query must match something. Devanagari and Latin are compared as they are
// (NFC, Latin lowercased), so "खट", "chakki", "चक्की" and "BPFO" all work.
const norm = (s: string) => s.normalize('NFC').toLowerCase().trim();
const WORD = /[\s·,.:;()\-–—"“”'’/×]+/;

function one(q: string, terms: string[]): number {
  let best = 0;
  for (const raw of terms) {
    const t = norm(raw);
    if (!t) continue;
    if (t.startsWith(q)) return 3;
    if (t.split(WORD).some((w) => w.startsWith(q))) best = Math.max(best, 2);
    else if (t.includes(q)) best = Math.max(best, 1);
  }
  return best;
}

/** 0 when the item does not match; otherwise 1–3, the weakest word of the query deciding. */
export function score(query: string, terms: string[]): number {
  const words = norm(query).split(WORD).filter(Boolean);
  if (!words.length) return 0;
  let s = 3;
  for (const w of words) { s = Math.min(s, one(w, terms)); if (!s) return 0; }
  return s;
}

/** What each kind of machine and shed is called on the floor, so a search in any language finds it. */
export const KIND_WORDS: Record<string, string[]> = {
  loom: ['loom', 'powerloom', 'लूम', 'करघा', 'माग', 'यंत्रमाग'],
  chakki: ['chakki', 'flour mill', 'चक्की', 'आटा चक्की', 'पिठाची गिरणी', 'गिरणी'],
  pump: ['pump', 'पंप', 'पंप हाउस', 'पंपघर'],
};
export const SHED_WORDS: Record<string, string[]> = {
  powerloom: ['powerloom shed', 'पावरलूम शेड', 'यंत्रमाग'],
  flourmill: ['flour mill', 'आटा चक्की', 'पिठाची गिरणी'],
  pumphouse: ['pump house', 'पंप हाउस', 'पंपघर'],
};
