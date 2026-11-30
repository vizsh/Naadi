// What Ask NAADI may answer from: the rulebook, the repair procedures, a glossary of the words on
// NAADI's screens, and the facts for the machine being looked at. Retrieval is local and cheap
// (word overlap with a little weighting), so only the few most relevant passages travel to the
// model: fewer tokens than a hosted knowledge base, and the same passages make the offline answer.
import { RULES } from '@/lib/rulebook';
import { procedureFor } from '@/lib/repair/procedures';
import { activeSetup, heroName, setActiveSetup, setupFromQuery, type FaultId } from '@/lib/model/setup';
import { getModel } from '@/lib/model';
import { ownerFacts } from '@/lib/agents/facts';

export interface Passage { id: string; title: string; text: string; source: string }

const GLOSSARY: [string, string][] = [
  ['Card', 'NAADI scores every machine once every six hours. Each score is a card: eight hole positions, one per channel. A hole means that channel left the machine’s own learned normal on that card.'],
  ['Hole', 'A punched hole on a card marks a channel (velocity, kurtosis, envelope, 1× shaft, 2× shaft, sound, current or temperature) whose value left this machine’s normal band for its operating regime.'],
  ['Watch and act', 'Watch (amber, a triangle) means a channel keeps leaving normal and NAADI is following it. Act (vermilion, a circle) means the forecast says repair before the next windows run out. Normal cards are grey squares.'],
  ['Envelope spectrum', 'The envelope spectrum is made by demodulating the high-frequency ringing that a bearing defect causes. A spall shows up as peaks at the bearing’s defect frequency and its harmonics, long before it is loud.'],
  ['BPFO', 'Ball pass frequency, outer race: how many times a second the balls roll over one point of the outer race. Computed from the bearing number on the motor plate and the shaft speed. Peaks at BPFO and its harmonics point to an outer-race spall.'],
  ['BPFI', 'Ball pass frequency, inner race. A spall on the inner race turns with the shaft, so the peaks at BPFI carry sidebands one shaft speed either side.'],
  ['Time to failure, P10 P50 P90', 'NAADI fits the wear curve since the change point and runs 2,000 Monte Carlo futures. P50 is the middle estimate of days left; P10 and P90 bound the range: one in ten futures fails before P10.'],
  ['Repair windows', 'NAADI prices each window (stop now, the next power cut, the weekly off, running to failure) as the chance of failing before it times the breakdown bill, plus the planned cost and lost output. The cheapest expected cost is recommended.'],
  ['Owner approval', 'Agents only prepare: they draft the dealer’s WhatsApp and hold the technician’s time. Nothing is sent until the owner approves, and every decision is sealed onto a tamper-evident log.'],
  ['Learned normal', 'NAADI needs no fault data. Each machine learns its own normal per operating regime from its first healthy week; a hole is a statistically unusual value against that normal.'],
  ['Sealed bearing 2RS', 'A bearing marked 2RS has two rubber seals and is greased for life. It is not regreased: when its grease fails, the bearing is replaced.'],
  ['Clip-on kit or phone', 'The clip-on kit measures vibration, sound, motor current and temperature. With a phone only, current and temperature have no sensor and the bearing is heard through the air, so tones stand lower over more noise.'],
  ['Paired phone', 'A phone paired from the floor’s QR code learns a machine’s normal on the device and sends only its cards (eight holes, a distance and a state) to the shed screen. Audio never leaves the phone.'],
  ['Data and honesty', 'All readings, machines and prices in the demo are synthetic and labelled so. The physics and maths that read them are real and run in the browser. No field pilot results are claimed.'],
];

let base: Passage[] | null = null;
function basePassages(): Passage[] {
  if (base) return base;
  const out: Passage[] = [];
  for (const r of RULES) out.push({ id: r.id, title: `Rule ${r.id}: ${r.name}`, source: 'Rulebook', text: `${r.name} (${r.family}; ${r.machines}). Signature: ${r.signature} Channels that punch: ${r.channels.join(', ')}. Evidence: ${r.evidence.map(([e, w]) => `${e} (likelihood ratio ${w})`).join('; ')}. Action: ${r.action} Source: ${r.source}.` });
  const seen = new Set<string>();
  for (const f of ['or', 'ir', 'lub', 'unb', 'aln', 'lsn'] as FaultId[]) {
    const p = procedureFor(f, '6205-2RS');
    if (!p) continue;
    for (const s of p.steps) {
      const id = `${p.title}:${s.id}`;
      if (seen.has(s.title)) continue;
      seen.add(s.title);
      out.push({ id, title: `${p.title}: ${s.title}`, source: 'Repair procedure', text: `${s.title}. ${s.do.join(' ')} Tools: ${s.tools.join(', ')}. About ${s.minutes} min.${s.safety ? ` Safety: ${s.safety}` : ''}${s.why ? ` Why: ${s.why}` : ''}` });
    }
  }
  for (const [t, x] of GLOSSARY) out.push({ id: `g:${t}`, title: t, source: 'Glossary', text: x });
  return (base = out);
}

const STOP = new Set('a an the of to in on for and or is are was be it this that what why how when which who does do i my me can should with at by from as if not no your you our we than then there their its'.split(' '));
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9ऀ-ॿ×\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 1 && !STOP.has(w));

/** The few passages most related to a question, plus the machine's own facts. */
export function retrieve(question: string, facts: Passage | null, k = 4): Passage[] {
  const q = new Set(words(question));
  const scored = basePassages().map((p) => {
    const t = words(p.title), b = words(p.text);
    let s = 0;
    for (const w of q) { if (t.includes(w)) s += 3; s += b.filter((x) => x === w).length; }
    return { p, s };
  }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, k).map((x) => x.p);
  return facts ? [facts, ...scored] : scored;
}

export const contextText = (ps: Passage[]) => ps.map((p, i) => `[${i + 1}] ${p.source} · ${p.title}\n${p.text}`).join('\n\n');

/** Without a model: the best passage, said plainly, with where it came from. */
export function offlineAnswer(ps: Passage[]): string {
  const best = ps.find((p) => p.source !== 'This machine') ?? ps[0];
  if (!best) return 'NAADI’s documents don’t cover that. Try the rulebook, the case file or the repair steps.';
  return `${best.text} (From ${best.source.toLowerCase()}: ${best.title}.)`;
}

/** This machine's facts as a passage, computed under the visitor's setup. */
export function machinePassage(setupQuery: string): Passage | null {
  const prev = activeSetup();
  try {
    setActiveSetup(setupFromQuery(new URLSearchParams(setupQuery)));
    const m = getModel();
    if (m.quiet || !m.loom.rul) return { id: 'facts', title: heroName(), source: 'This machine', text: `${heroName()}: nothing has left its normal this fortnight. There is nothing to repair.` };
    const f = ownerFacts(m, { scenario: { powerCut: true, partInStock: true }, useNote: true, decision: 'open' });
    return { id: 'facts', title: f.machine, source: 'This machine', text: `Most likely cause: ${f.likelyCause}, ${f.probability} (rule ${f.rule}). Evidence: ${f.evidence.join('; ')}. Time to failure: ${f.timeToFailure}. Recommended window: ${f.recommendedWindow} (${f.windowNote}), chance of failing first ${f.chanceOfFailingFirst}, expected cost ${f.expectedCost} against a breakdown bill of ${f.breakdownBill}. Part: ${f.part}.` };
  } catch {
    return null;
  } finally {
    setActiveSetup(prev);
  }
}
