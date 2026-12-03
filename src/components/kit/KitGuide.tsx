'use client';
// Where the kit goes (docs/23 §4). A sensor in the wrong place makes every reading useless, and a
// first installer puts it on the fan cowl, the end that is easiest to reach. This page shows the
// right place three ways: an ink diagram (works anywhere, offline, without WebGL), the motor at
// real size in AR on Android (Google's Scene Viewer, opened by intent with an uncompressed copy
// that only this page links to), and the same markers on the 3D shed's inspected motor.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useNaadi } from '@/lib/store';
import { useUi } from '@/lib/ui-text';
import { heroName } from '@/lib/model/setup';
import { Icon } from '@/components/shell/Icons';

const INK = '#17191C', ACT = '#C8372A', GHOST = 'rgba(23,25,28,.35)';

/** Scene Viewer's intent: what <model-viewer> opens on Android, without the library. */
function sceneViewer(fileUrl: string, title: string, back: string) {
  const q = new URLSearchParams({ file: fileUrl, mode: 'ar_preferred', title, resizable: 'false' });
  return `intent://arvr.google.com/scene-viewer/1.2?${q}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=${encodeURIComponent(back)};end;`;
}

export function KitGuide() {
  const K = useUi().kit;
  const kit = useNaadi((s) => s.setup.kit);
  const setKitGuide = useNaadi((s) => s.setKitGuide);
  const router = useRouter();
  const phone = kit === 'phone';
  const [android, setAndroid] = useState(false);
  const [origin, setOrigin] = useState('');
  useEffect(() => {
    const raf = requestAnimationFrame(() => { setAndroid(/Android/i.test(navigator.userAgent)); setOrigin(window.location.origin); });
    return () => cancelAnimationFrame(raf);
  }, []);
  const file = `${origin}/models/ar/motor-${phone ? 'phone' : 'kit'}.glb`;
  return (
    <section className="view-kit" aria-labelledby="kit-title">
      <div className="region kit-head">
        <h1 id="kit-title">{K.title}</h1>
        <p className="sub">{phone ? K.phone : K.kit}</p>
        <div className="actions">
          {android && origin && <a className="btn primary" href={sceneViewer(file, heroName(), `${origin}/kit`)} rel="noreferrer"><Icon name="eye" />{K.ar}</a>}
          <button type="button" className={`btn${android ? '' : ' primary'}`} onClick={() => { setKitGuide(true); router.push('/floor'); }}><Icon name="explode" />{K.see3d}</button>
        </div>
        {android && <p className="fine">{K.arNote}</p>}
      </div>
      <figure className="region kit-figure">
        {/* the motor from the side, in ink: the pulley end on the left, the fan end on the right */}
        <svg viewBox="0 0 420 220" role="img" aria-label={K.diagram}>
          <defs><marker id="kit-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8z" fill={INK} /></marker></defs>
          <g fill="none" stroke={INK} strokeWidth="1.5">
            <rect x="98" y="176" width="212" height="12" />
            <rect x="110" y="86" width="180" height="90" />
            {[100, 114, 128, 142, 156].map((y) => <path key={y} d={`M120 ${y}H280`} strokeWidth="0.7" />)}
            <rect x="180" y="70" width="40" height="16" />
            <rect x="88" y="94" width="22" height="74" strokeWidth="2" />
            <rect x="48" y="126" width="40" height="10" />
            <rect x="290" y="92" width="36" height="78" />
          </g>
          {phone
            ? <rect x="70" y="84" width="58" height="8" fill="#2A3034" />
            : <rect x="88" y="78" width="22" height="16" fill="#F2F3EF" stroke={INK} strokeWidth="1.2" />}
          <ellipse cx="99" cy={phone ? 88 : 80} rx={phone ? 40 : 26} ry="7" fill="none" stroke={INK} strokeWidth="1.6" />
          <path d={`M99 22V${phone ? 70 : 62}`} stroke={INK} strokeWidth="1.8" markerEnd="url(#kit-arrow)" />
          <g stroke={ACT} strokeWidth="3"><path d="M296 110l24 40M320 110l-24 40" /></g>
          <text x="99" y="16" textAnchor="middle" className="t-cap">{phone ? K.herePhone : K.here}</text>
          <path d="M308 86V52" stroke={ACT} strokeWidth="1" />
          <text x="400" y="44" textAnchor="end" className="t-cap" fill={ACT}>{K.not}</text>
          <text x="60" y="210" className="t-cap" fill={GHOST}>← {K.pulley}</text>
          <text x="360" y="210" textAnchor="end" className="t-cap" fill={GHOST}>{K.fan} →</text>
        </svg>
        <figcaption className="fine">{K.diagram}</figcaption>
      </figure>
      <p><Link className="link" href="/lab">{useUi().lab.title}<Icon name="right" /></Link></p>
    </section>
  );
}
