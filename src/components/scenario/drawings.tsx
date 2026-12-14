// Line drawings of the three scenarios' machines, in the ink of a technical sketch: a powerloom
// with its motor and belt, a chakki with a phone propped against it, and a monoblock pump lifting
// water to a channel. Strokes draw themselves in (CSS: .sc-draw) and the NAADI kit's light is the
// only paint. Decorative: the words beside them say what they show.
import type { ShedId } from '@/lib/model/setup';

const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
/** a stroke that draws itself in, `i` steps after the first */
const d = (i: number) => ({ ...S, pathLength: 1, className: 'sc-draw', style: { '--d': i } as React.CSSProperties });

function Cards({ x0, n, paint }: { x0: number; n: number; paint: ('w' | 'a' | '')[] }) {
  return (
    <g className="sc-chain">
      <path {...d(0)} d={`M${x0 - 6} 30 H${x0 + n * 15 + 2}`} />
      {Array.from({ length: n }, (_, i) => {
        const x = x0 + i * 15, p = paint[i] ?? '';
        return (
          <g key={i} className={p ? `sc-card is-${p}` : 'sc-card'} style={{ '--i': i } as React.CSSProperties}>
            <rect x={x} y={34} width={11} height={15} />
            {(p || i % 3 === 1) && <circle cx={x + 5.5} cy={41.5} r={1.6} />}
          </g>
        );
      })}
    </g>
  );
}

function Loom() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true" className="sc-art">
      <Cards x0={92} n={10} paint={['', '', '', '', '', 'w', 'w', 'w', 'a', 'a']} />
      <path {...d(1)} d="M12 202 H308" />
      <path {...d(2)} d="M70 202 V74 M250 202 V74 M70 74 H250 M70 154 H250" />
      <circle {...d(3)} cx={96} cy={128} r={16} />
      <circle {...d(3)} cx={224} cy={118} r={12} />
      <path {...d(4)} d="M98 113 L176 96 L222 107 M99 117 L176 101 L222 110 M100 121 L176 106 L222 113 M101 125 L176 111 L222 116" />
      <path {...d(4)} d="M150 82 V130 M160 82 V130" />
      <rect {...d(5)} x={172} y={86} width={8} height={36} />
      <rect {...d(6)} x={84} y={166} width={46} height={26} rx={3} />
      <path {...d(6)} d="M92 169 V189 M99 169 V189 M106 169 V189 M113 169 V189" />
      <path {...d(7)} d="M130 179 H139" />
      <circle {...d(7)} cx={144} cy={179} r={7} />
      <circle {...d(7)} cx={208} cy={160} r={12} />
      <path {...d(8)} d="M144 172 L208 148 M144 186 L208 172" />
      <rect {...d(8)} x={116} y={158} width={11} height={8} />
      <circle className="sc-led" cx={121.5} cy={162} r={2} />
    </svg>
  );
}

function Chakki() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true" className="sc-art">
      <Cards x0={104} n={9} paint={['', '', '', 'w', 'w', 'w', 'w', 'w', 'a']} />
      <path {...d(1)} d="M12 202 H308" />
      <path {...d(2)} d="M128 202 V150 H236 V202" />
      <rect {...d(3)} x={138} y={112} width={88} height={38} rx={4} />
      <path {...d(3)} d="M144 131 H220" />
      <path {...d(4)} d="M148 112 L128 64 H236 L216 112" />
      <path {...d(4)} d="M150 78 h2 M164 86 h2 M178 74 h2 M192 84 h2 M206 76 h2 M171 96 h2 M199 94 h2" />
      <path {...d(5)} d="M226 158 L256 172 V188" />
      <rect {...d(5)} x={246} y={180} width={30} height={22} rx={2} />
      <rect {...d(6)} x={34} y={166} width={48} height={26} rx={3} />
      <path {...d(6)} d="M42 169 V189 M49 169 V189 M56 169 V189 M63 169 V189" />
      <circle {...d(7)} cx={94} cy={179} r={8} />
      <circle {...d(7)} cx={128} cy={168} r={11} />
      <path {...d(7)} d="M94 171 L128 157 M94 187 L128 179" />
      <g transform="rotate(-9 214 132)">
        <rect {...d(8)} x={207} y={118} width={15} height={27} rx={2.5} />
        <circle className="sc-led" cx={214.5} cy={141} r={1.8} />
      </g>
      <path {...d(8)} className="sc-draw sc-waves" d="M232 120 q6 8 0 16 M238 115 q10 13 0 26" />
    </svg>
  );
}

function Pump() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true" className="sc-art">
      <Cards x0={70} n={10} paint={['', '', '', '', 'w', 'w', 'w', 'a', 'a', 'a']} />
      <path {...d(1)} d="M12 196 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 M20 206 q8 -4 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0 t16 0" />
      <path {...d(2)} d="M52 150 H232 V160 H52 Z" />
      <rect {...d(3)} x={60} y={108} width={14} height={34} rx={2} />
      <rect {...d(3)} x={74} y={104} width={80} height={42} rx={4} />
      <path {...d(4)} d="M84 107 V143 M92 107 V143 M100 107 V143 M108 107 V143 M116 107 V143" />
      <rect {...d(4)} x={154} y={119} width={10} height={12} />
      <circle {...d(5)} cx={190} cy={125} r={25} />
      <path {...d(5)} d="M190 125 m-6 0 a6 6 0 1 1 6 6 a12 12 0 1 1 -12 -12" />
      <path {...d(6)} d="M190 150 V190 M198 150 V190" />
      <path {...d(7)} d="M186 100 V58 H286 V80 M194 100 V66 H278 V80" />
      <path {...d(7)} d="M266 80 H308 V100 H266 Z" />
      <path {...d(8)} d="M272 88 q5 -3 10 0 t10 0 t10 0" />
      <rect {...d(8)} x={138} y={96} width={11} height={8} />
      <circle className="sc-led" cx={143.5} cy={100} r={2} />
    </svg>
  );
}

export function MachineArt({ shed }: { shed: ShedId }) {
  return shed === 'flourmill' ? <Chakki /> : shed === 'pumphouse' ? <Pump /> : <Loom />;
}
