'use client';
// The pieces around a machine on Your machine (docs/35): the row of every machine this browser
// holds, the check-in that is due, the card as a picture to share, a daily reminder for the
// calendar, the printed report, and the sound and feel of a new card being punched.
import { useEffect, useRef, useState } from 'react';
import { cue } from '@/lib/audio/cues';
import { useNaadi } from '@/lib/store';
import type { Held } from '@/lib/byom/client';
import type { MachineView, ReportCard } from '@/lib/byom/types';
import { StatusIcon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

const DAY = 864e5;

/** How long ago, in the visitor's language, against a clock that ticks once a minute (read after
 *  mount, so the server and the first render agree). */
export function useSince() {
  const S = useUi().viz.since;
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = window.setTimeout(tick, 0), i = window.setInterval(tick, 60e3);
    return () => { window.clearTimeout(t); window.clearInterval(i); };
  }, []);
  const since = (at: number) => {
    if (!now) return '…';
    const s = Math.max(0, now - at) / 1000;
    if (s < 90) return S.now;
    if (s < 5400) return S.min(Math.round(s / 60));
    if (s < 129600) return S.h(Math.round(s / 3600));
    return S.d(Math.round(s / 86400));
  };
  return { since, now };
}

// ------------------------------------------------------------------ every machine, in a row
export function Fleet({ list, curId, onPick }: { list: Held[]; curId: string | null; onPick: (id: string) => void }) {
  const V = useUi().viz.fleet, M = useUi().mine;
  const { since } = useSince();
  return (
    <nav className="region mine-fleet" aria-label={V.title}>
      <h2>{V.title}</h2>
      <ul>
        {list.map((h) => {
          const l = h.last;
          const st = l?.phase === 'watching' ? l.state : null;
          return (
            <li key={h.id}>
              <button type="button" className={`mine-fl${st ? ` is-${st}` : ''}`} aria-current={h.id === curId ? 'true' : undefined} onClick={() => onPick(h.id)}>
                <b>{h.name}</b>
                <span>{st ? <><StatusIcon state={st} /> {M.states[st]} <span className="mono">{l!.idx.toFixed(2)}×</span></> : l ? V.learning(l.need) : '…'}</span>
                <small>{l?.at ? V.ago(since(l.at)) : V.never}</small>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// ------------------------------------------------------------------ a check-in is due
export function DueBanner({ h, onRecord }: { h: Held; onRecord: () => void }) {
  const V = useUi().viz.remind;
  const { since, now } = useSince();
  const at = h.last?.at;
  if (!at || !now || now - at < DAY) return null;
  return (
    <div className="region mine-due" role="status">
      <p>{V.due(since(at))}</p>
      <button type="button" className="btn primary" onClick={onRecord}>{V.now}</button>
    </div>
  );
}

// ------------------------------------------------------------------ a daily reminder (.ics)
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
/** A calendar file with one event a day at `hhmm`, local time, starting at the next one. The link
 *  is the page, never the machine's key: a calendar is synced to places a key should not go. */
export function reminderFile(name: string, id: string, hhmm: string, title: string, body: string) {
  const [hh, mm] = hhmm.split(':').map((x) => Number(x) || 0);
  const start = new Date();
  start.setHours(hh, mm, 0, 0);
  if (start.getTime() <= Date.now()) start.setDate(start.getDate() + 1);
  const local = `${start.getFullYear()}${pad(start.getMonth() + 1)}${pad(start.getDate())}T${pad(hh)}${pad(mm)}00`;
  const url = `${location.origin}/mine`;
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NAADI//Your machine//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${id}-${Date.now()}@naadi`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${local}`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
    `SUMMARY:${icsText(title)}`, `DESCRIPTION:${icsText(`${body}\n${url}`)}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return new File([lines.join('\r\n') + '\r\n'], `naadi-${name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() || 'machine'}-daily.ics`, { type: 'text/calendar' });
}
export function saveFile(f: File) {
  const url = URL.createObjectURL(f);
  const a = document.createElement('a');
  a.href = url; a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function Remind({ h, onNote }: { h: Held; onNote: (n: { text: string; bad?: boolean }) => void }) {
  const V = useUi().viz.remind;
  const [at, setAt] = useState('09:00');
  return (
    <div className="mine-remind">
      <label><span>{V.at}</span><input type="time" value={at} onChange={(e) => setAt(e.target.value || '09:00')} /></label>
      <button type="button" className="btn" onClick={() => { saveFile(reminderFile(h.name, h.id, at, V.title(h.name), V.body)); onNote({ text: V.made }); }}>{V.button}</button>
    </div>
  );
}

// ------------------------------------------------------------------ the card as a picture
const STATE_BG = { normal: '#E2E6DD', watch: '#d99a00', act: '#c8372a' } as const;
function fontOf(v: string, fallback: string) {
  const f = getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  return f || fallback;
}
/** Draws the latest card as a 1080 × 1080 picture in the app's own paper and ink. */
export async function cardPicture(v: MachineView, words: { state: string; idx: string; cause: string | null; foot: string; when: string }) {
  await document.fonts?.ready;
  const S = 1080, c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  if (!g) throw new Error('no canvas');
  const sans = fontOf('--sans', 'system-ui, sans-serif'), mono = fontOf('--mono', 'ui-monospace, monospace');
  const r = v.report, last = r.cards[r.cards.length - 1];
  // point paper
  g.fillStyle = '#f3f4ef'; g.fillRect(0, 0, S, S);
  for (let p = 0; p <= S; p += 18) { g.fillStyle = p % 144 === 0 ? 'rgba(64,108,98,0.2)' : 'rgba(64,108,98,0.09)'; g.fillRect(p, 0, 1, S); g.fillRect(0, p, S, 1); }
  // the cell
  g.fillStyle = '#f9faf6'; g.fillRect(72, 72, S - 144, S - 144);
  g.strokeStyle = '#17191c'; g.lineWidth = 2; g.strokeRect(72, 72, S - 144, S - 144);
  g.fillStyle = '#17191c'; g.textBaseline = 'alphabetic';
  g.font = `600 30px ${sans}`; g.fillText('नाडी NAADI', 120, 150);
  g.font = `400 24px ${mono}`; g.fillStyle = '#41474e'; g.fillText(words.when, 120, 196);
  g.fillStyle = '#17191c'; g.font = `600 66px ${sans}`;
  g.fillText(v.machine.name.slice(0, 26), 120, 290);
  // the card itself: two rows of four holes, the card in its state's colour
  const cx = 120, cy = 340, cw = 430, ch = 250;
  g.fillStyle = STATE_BG[last?.state ?? 'normal']; g.fillRect(cx, cy, cw, ch);
  const holes = last?.holes ?? [];
  for (let i = 0; i < 8; i++) {
    const hx = cx + 70 + (i % 4) * 97, hy = cy + 80 + Math.floor(i / 4) * 92;
    g.beginPath(); g.arc(hx, hy, 26, 0, Math.PI * 2);
    if (holes[i]) { g.fillStyle = '#17191c'; g.fill(); } else { g.strokeStyle = last?.state === 'act' ? 'rgba(249,250,246,.6)' : 'rgba(23,25,28,.35)'; g.lineWidth = 3; g.stroke(); }
  }
  // state and index
  g.fillStyle = '#17191c'; g.font = `600 64px ${sans}`; g.fillText(words.state, 600, 420);
  g.font = `400 30px ${mono}`; g.fillText(words.idx, 600, 470);
  if (words.cause) { g.font = `500 34px ${sans}`; wrap(g, words.cause, 600, 530, 380, 42); }
  // the trend: the index card by card, with the edge of normal at 1
  const cards = r.cards.slice(-40), tx = 120, ty = 660, tw = S - 240, th = 220;
  const top = Math.max(2, ...cards.map((k) => k.idx)) * 1.1;
  const px = (i: number) => tx + (i * tw) / Math.max(1, cards.length - 1), py = (val: number) => ty + th - (val / top) * th;
  g.strokeStyle = 'rgba(64,108,98,0.28)'; g.lineWidth = 2; g.setLineDash([8, 8]);
  g.beginPath(); g.moveTo(tx, py(1)); g.lineTo(tx + tw, py(1)); g.stroke(); g.setLineDash([]);
  g.strokeStyle = '#17191c'; g.lineWidth = 3; g.beginPath();
  cards.forEach((k, i) => (i ? g.lineTo(px(i), py(k.idx)) : g.moveTo(px(i), py(k.idx)))); g.stroke();
  cards.forEach((k, i) => { g.fillStyle = k.baseline ? '#f9faf6' : STATE_BG[k.state] === '#E2E6DD' ? '#17191c' : STATE_BG[k.state]; g.fillRect(px(i) - 7, py(k.idx) - 7, 14, 14); if (k.baseline) { g.strokeStyle = '#17191c'; g.lineWidth = 2; g.strokeRect(px(i) - 7, py(k.idx) - 7, 14, 14); } });
  g.fillStyle = '#41474e'; g.font = `400 22px ${mono}`; g.fillText('1×', tx + tw + 8, py(1) + 7);
  g.fillStyle = '#41474e'; g.font = `400 24px ${sans}`; g.fillText(words.foot, 120, S - 112);
  g.font = `400 22px ${mono}`; g.textAlign = 'right'; g.fillText(location.host, S - 120, S - 112); g.textAlign = 'left';
  return new Promise<File>((ok, no) => c.toBlob((b) => (b ? ok(new File([b], `naadi-${v.machine.name.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase() || 'machine'}-card.png`, { type: 'image/png' })) : no(new Error('no picture'))), 'image/png'));
}
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, w: number, lh: number) {
  let line = '', yy = y;
  for (const word of text.split(' ')) {
    const t = line ? `${line} ${word}` : word;
    if (g.measureText(t).width > w && line) { g.fillText(line, x, yy); line = word; yy += lh; } else line = t;
  }
  if (line) g.fillText(line, x, yy);
}

// ------------------------------------------------------------------ a new card, punched
export const PUNCH_AT = 380, PUNCH_STEP = 130;
/** The seq of a card that has just arrived (null otherwise), with a punch per hole in time with
 *  the CSS (when the sound layer is on) and a buzz on act. The first view of a page is not new. */
export function usePunch(cards: Pick<ReportCard, 'seq' | 'holes' | 'state' | 'baseline'>[], reduced: boolean) {
  const [fresh, setFresh] = useState<number | null>(null);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    const c = cards[cards.length - 1];
    const top = c?.seq ?? 0, was = seen.current;
    seen.current = top;
    if (was === null || top <= was || !c) return;
    const timers: number[] = [window.setTimeout(() => setFresh(top), 0)];
    const n = c.holes.filter(Boolean).length;
    if (useNaadi.getState().soundOn && n) {
      if (reduced) cue('punch');
      else for (let k = 0; k < n; k++) timers.push(window.setTimeout(() => cue('punch'), PUNCH_AT + k * PUNCH_STEP));
    }
    if (c.state === 'act' && !c.baseline) timers.push(window.setTimeout(() => navigator.vibrate?.([40, 60, 40]), reduced ? 0 : PUNCH_AT + n * PUNCH_STEP + 40));
    // timers are not cleared on a re-render: a punch once started finishes
  }, [cards, reduced]);
  return fresh;
}

/** Each punched hole's place in the order of punching, for the stepped CSS (docs/35). */
export function holeDots(holes: boolean[], punching: boolean) {
  let k = 0;
  return holes.map((x, j) => <i key={j} className={x ? 'is-hole' : ''} style={punching && x ? ({ ['--k' as string]: k++ }) : undefined} />);
}
export const punchStyle = (holes: boolean[]) => ({ ['--n' as string]: holes.filter(Boolean).length, ['--at' as string]: `${PUNCH_AT}ms`, ['--step' as string]: `${PUNCH_STEP}ms` }) as React.CSSProperties;
