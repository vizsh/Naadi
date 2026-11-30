'use client';
// The Live Lab's machine on the floor. It gets its own row under the card record because its
// cards are two seconds long, not six hours: the same idea at a different clock. Newest right.
import Link from 'next/link';
import { useRef } from 'react';
import { CHANNELS } from '@/lib/lab/engine';
import { useFeedCards, useLab, usePaired, type FeedKind } from '@/lib/lab/live';
import { useWidth } from '@/lib/hooks';
import { hideTip, tipAt } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { Icon, StatusIcon } from '@/components/shell/Icons';
import { PAINT, holeR } from '@/components/record/cards';

const N = 60;

const what = (kind: FeedKind, source: string | null) => (kind === 'phone' ? 'a paired phone' : source === 'mic' ? 'your microphone' : 'synthesised fan');

export function LiveBand({ kind, selected, onSelect }: { kind: FeedKind; selected: boolean; onSelect: () => void }) {
  const cards = useFeedCards(kind);
  const source = useLab((s) => s.source, null);
  const { st } = useT();
  const wrap = useRef<HTMLDivElement>(null);
  const W = useWidth(wrap) || 900;
  const pitch = Math.max(9, Math.min(13, Math.floor((W - 8) / N)));
  const cell = pitch - 2, H = cell + 22;
  const shown = cards.slice(-N);
  const last = cards[cards.length - 1];
  const tip = (e: React.PointerEvent) => {
    const t = (e.target as Element).closest('[data-j]') as SVGElement | null;
    if (!t) return hideTip();
    const c = shown[Number(t.dataset.j)];
    if (!c) return tipAt(e, 'Not yet punched', ['One card every two seconds']);
    const names = CHANNELS.filter((_, i) => c.holes[i]);
    tipAt(e, st(c.state), [`Live card ${c.id}`, names.length ? `Holes: ${names.join(', ')}` : 'No holes: every channel inside the normal you taught it', `Mean distance ${c.dMean.toFixed(1)}`]);
  };
  return (
    <div className={`live-band${selected ? ' is-sel' : ''}`}>
      <button type="button" className="live-band-label" aria-pressed={selected} onClick={onSelect}>
        <StatusIcon state={last?.state ?? 'normal'} size={14} />
        <span><strong>{kind === 'phone' ? 'Paired phone' : 'Live machine'}</strong><span>{what(kind, source)} · 1 card = 2 s</span></span>
      </button>
      <div className="scroll-x" ref={wrap}>
        <svg width={Math.max(W, N * pitch + 8)} height={H} role="img" aria-label="Live machine card chain, one card every two seconds" onPointerMove={tip} onPointerLeave={hideTip}>
          {Array.from({ length: N }, (_, j) => {
            const c = shown[j - (N - shown.length)];
            const x = 4 + j * pitch;
            if (!c) return <rect key={'b' + j} x={x + 0.5} y={4.5} width={cell - 1} height={cell - 1} className="c-blank" data-j={j - (N - shown.length)} />;
            const n = c.holes.filter(Boolean).length;
            const r = holeR(n, cell);
            return (
              <g key={'c' + c.id}>
                <rect x={x} y={4} width={cell} height={cell} fill={PAINT[c.state]} data-j={j - (N - shown.length)} />
                {r > 0 && <circle cx={x + cell / 2} cy={4 + cell / 2} r={r} fill="var(--ink)" pointerEvents="none" />}
              </g>
            );
          })}
          <text x={4} y={H - 2} className="t-cap">{cards.length ? (kind === 'phone' ? `${cards.length} cards received from the phone, over the server` : `${cards.length} cards since you taught it normal`) : 'Waiting for the first card'}</text>
          <text x={4 + N * pitch - 2} y={H - 2} className="t-cap" textAnchor="end">now</text>
        </svg>
      </div>
    </div>
  );
}

/** The readout when the live machine is selected on the floor. */
export function LiveReadout({ kind }: { kind: FeedKind }) {
  const { st } = useT();
  const cards = useFeedCards(kind);
  const source = useLab((s) => s.source, null);
  const labD2 = useLab((s) => Math.round(s.d2 * 10) / 10, 0);
  const labThr = useLab((s) => s.threshold, 0);
  const phoneThr = usePaired((s) => s.device?.threshold ?? 0, 0);
  const last = cards[cards.length - 1];
  // a paired phone sends each card's mean distance, not the live frame's
  const d2 = kind === 'phone' ? last?.dMean ?? 0 : labD2, thr = kind === 'phone' ? phoneThr : labThr;
  const state = last?.state ?? 'normal';
  const holes = last ? CHANNELS.filter((_, i) => last.holes[i]) : [];
  return (
    <div className="readout">
      <div className="ro-head" aria-live="polite">
        <StatusIcon state={state} />
        {kind === 'phone' ? 'Paired phone' : 'Live machine'}
        <span>· {st(state)}</span>
      </div>
      <p>{kind === 'phone' ? 'A phone at the machine, sending over the server' : `Your ${source === 'mic' ? 'microphone' : 'synthesised fan'}`} · {cards.length} cards · one every 2 s</p>
      <p>{!last ? 'Waiting for the first card.' : holes.length ? <>Holes in <b>{holes.join(', ')}</b></> : 'No holes: every channel inside the normal you taught it'}</p>
      <p>{kind === 'phone' ? 'Last card’s distance' : 'Distance'} <b className="mono">{d2.toFixed(1)}</b> against its own threshold of {thr.toFixed(1)}</p>
      {kind === 'lab' && <Link className="link" href="/lab">Open the Live Lab<Icon name="right" /></Link>}
    </div>
  );
}
