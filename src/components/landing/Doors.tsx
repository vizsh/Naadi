'use client';
// Three ways in (docs/35): break a machine by hand, teach NAADI your own, or let a room decide.
// Each door is drawn in ink lines; pointing at one (or focusing it) sets its drawing going, in
// steps, as everything moves here. Reduced motion keeps the drawings still.
import Link from 'next/link';
import { Icon } from '@/components/shell/Icons';
import { useUi } from '@/lib/ui-text';

const rise = (i: number) => ({ 'data-rise': '', style: { '--i': i } as React.CSSProperties });

function FanDrawing() {
  return (
    <svg viewBox="0 0 180 120" aria-hidden="true" className="dr dr-fan">
      <line x1="70" y1="62" x2="70" y2="104" /><path d="M48 106h44" />
      <circle cx="70" cy="52" r="40" className="dr-faint" />
      <g className="dr-spin">
        {[0, 120, 240].map((a) => <ellipse key={a} cx="70" cy="32" rx="9" ry="19" transform={`rotate(${a} 70 52)`} />)}
        <circle cx="70" cy="22" r="5" className="dr-coin" />
      </g>
      <circle cx="70" cy="52" r="5" className="dr-fill" />
      {/* a base bolt, backed off: the head stands clear of its plate */}
      <path d="M112 106h40" />
      <g className="dr-bolt">
        <rect x="124" y="68" width="16" height="9" />
        <path d="M128 77v29M136 77v29" />
        <path d="M128 84l8 3M128 91l8 3M128 98l8 3" className="dr-faint" />
      </g>
    </svg>
  );
}
function PhoneDrawing() {
  return (
    <svg viewBox="0 0 180 120" aria-hidden="true" className="dr dr-phone">
      <rect x="18" y="26" width="38" height="70" rx="6" /><circle cx="37" cy="88" r="2.5" className="dr-fill" />
      <g className="dr-card"><rect x="24" y="34" width="26" height="16" /><circle cx="30" cy="40" r="2" className="dr-fill" /><circle cx="37" cy="40" r="2" /><circle cx="44" cy="40" r="2" className="dr-fill" /><circle cx="30" cy="45" r="2" /><circle cx="37" cy="45" r="2" /><circle cx="44" cy="45" r="2" /></g>
      <g className="dr-waves"><path d="M70 50a14 14 0 0 1 0 22" /><path d="M78 44a22 22 0 0 1 0 34" /><path d="M86 38a30 30 0 0 1 0 46" /></g>
      <rect x="104" y="42" width="48" height="38" rx="3" />
      {[110, 118, 126, 134, 142].map((x) => <line key={x} x1={x} y1="42" x2={x} y2="80" className="dr-faint" />)}
      <path d="M152 61h18" /><path d="M108 80v12h40v-12" />
    </svg>
  );
}
function RoomDrawing() {
  return (
    <svg viewBox="0 0 180 120" aria-hidden="true" className="dr dr-room">
      <rect x="48" y="10" width="84" height="52" />
      <g className="dr-qr">{[[56, 18], [64, 18], [56, 26], [72, 26], [64, 34], [56, 42], [72, 42], [64, 50]].map(([x, y]) => <rect key={`${x}${y}`} x={x} y={y} width="6" height="6" className="dr-fill" />)}</g>
      <g className="dr-tally"><rect x="96" y="40" width="10" height="16" className="dr-fill" /><rect x="110" y="48" width="10" height="8" /></g>
      {[30, 82, 134].map((x, i) => (
        <g key={x} className={`dr-voter dr-v${i}`}><rect x={x} y="76" width="18" height="32" rx="3" /><path d={i === 1 ? `M${x + 5} ${88}l8 8M${x + 13} ${88}l-8 8` : `M${x + 4} ${92}l4 4l7 -9`} /></g>
      ))}
    </svg>
  );
}

export function Doors() {
  const D = useUi().viz.doors;
  const doors = [
    { href: '/break', art: <FanDrawing />, t: D.break },
    { href: '/mine', art: <PhoneDrawing />, t: D.mine },
    { href: '/audience', art: <RoomDrawing />, t: D.aud },
  ];
  return (
    <section className="ld-sec ld-doors" id="try" aria-labelledby="ld-try">
      <h2 id="ld-try" {...rise(0)}>{D.title}</h2>
      <p className="ld-sub" {...rise(1)}>{D.sub}</p>
      <div className="ld-door-row">
        {doors.map((d, i) => (
          <div key={d.href} {...rise(i + 1)}>
            <Link className="ld-door" href={d.href}>
              <span className="ld-door-art">{d.art}</span>
              <strong>{d.t.h}</strong>
              <span>{d.t.p}</span>
              <span className="ld-door-go">{d.t.go}<Icon name="right" /></span>
            </Link>
          </div>
        ))}
      </div>
    </section>
  );
}
