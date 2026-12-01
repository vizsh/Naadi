// Fails when a component shows English the owner cannot switch away from: a JSX text node, or a
// string placed straight into JSX, with four or more English words that does not come through
// the text system (t() / useUi() / useTranslated()). Units, rule ids and proper nouns are allowed.
//   npm run check:i18n            list and fail
//   npm run check:i18n -- --count print the count only
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = join(__dirname, '..', 'src', 'components');
// components that are allowed to stay English: third-party code kept as published
const SKIP = new Set(['bits/DecryptedText.tsx', 'bits/Waves.tsx']);
// words that are the same in every language here: names, units, ids
const ALLOW = /^(NAADI|BPFO|BPFI|FTF|BSF|Lyzr|Claude|WhatsApp|Hz|kHz|dB|rpm|mm|min|ms|kW|P10|P50|P90|OK|QR|JSON|WAV|CSV|NASA|IMS|CWRU|MIMII|OpenFreeMap|OpenStreetMap|MapLibre|Kokoro|GitHub|Ichalkaranji|Amravati|Yavatmal|Laxmi|Ramesh|Patil|Sunita)$/;

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.tsx') ? [p] : [];
  });
}

// a file path or URL is a name, not a sentence
const englishWords = (s: string) => /^\s*[\w.-]+(\/[\w.-]+)+\s*$/.test(s) ? 0 : s.split(/[\s·,.;:()!?/–—-]+/).filter((w) => /^[A-Za-z][a-z’']+$/.test(w) && !ALLOW.test(w)).length;

interface Hit { file: string; line: number; text: string }
const hits: Hit[] = [];
for (const file of files(ROOT)) {
  const rel = relative(ROOT, file).replace(/\\/g, '/');
  if (SKIP.has(rel)) continue;
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (n: ts.Node) => {
    let text: string | null = null;
    if (ts.isJsxText(n)) text = n.text;
    // a string or template written straight into JSX: {'...'} or {`...`}
    else if (ts.isJsxExpression(n) && n.expression && (ts.isStringLiteral(n.expression) || ts.isNoSubstitutionTemplateLiteral(n.expression) || ts.isTemplateExpression(n.expression)) && !ts.isJsxAttribute(n.parent)) text = n.expression.getText(src).slice(1, -1).replace(/\$\{[^}]*\}/g, ' ');
    if (text !== null) {
      const t = text.replace(/\s+/g, ' ').trim();
      if (englishWords(t) >= 4) hits.push({ file: rel, line: src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1, text: t.slice(0, 400) });
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
}

if (process.argv.includes('--count')) { console.log(hits.length); process.exit(0); }
const byFile = new Map<string, Hit[]>();
for (const h of hits) byFile.set(h.file, [...(byFile.get(h.file) ?? []), h]);
for (const [f, hs] of [...byFile].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${f}  ·  ${hs.length}`);
  if (!process.argv.includes('--files')) for (const h of hs) console.log(`    ${h.line}: ${h.text}`);
}
console.log(`\n${hits.length} untranslated English text node(s) in ${byFile.size} file(s)`);
if (hits.length) process.exit(1);
