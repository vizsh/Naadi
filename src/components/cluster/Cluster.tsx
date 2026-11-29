'use client';
// The cluster: every shed of one kind around a town, each a full NAADI run, on a real map restyled
// to paper and ink (MapLibre GL with OpenFreeMap tiles). Pins carry the ISO status shapes; the list
// beside it is the technician's week, ranked by what waiting would cost. Opening a shed loads its
// exact setup onto the floor. Without signal the map falls back to a drawing of the same positions.
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Map as MlMap, Marker } from 'maplibre-gl';
import { buildCluster, TOWNS, type ClusterShed } from '@/lib/cluster';
import { inr } from '@/lib/model/core';
import { activeSetup } from '@/lib/model/setup';
import { SHEDS } from '@/lib/model/sheds';
import { useNaadi } from '@/lib/store';
import { useReducedMotion } from '@/lib/hooks';
import { Count } from '@/components/shell/Count';
import { Icon, StatusIcon } from '@/components/shell/Icons';

const SHAPE: Record<string, string> = {
  act: '<svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="8" fill="#c8372a" stroke="#17191c" stroke-width="1.2"/></svg>',
  watch: '<svg viewBox="0 0 20 20" width="20" height="20"><path d="M10 2.5 18 17H2Z" fill="#d99a00" stroke="#17191c" stroke-width="1.2" stroke-linejoin="round"/></svg>',
  normal: '<svg viewBox="0 0 20 20" width="16" height="16"><rect x="3" y="3" width="14" height="14" fill="#f9faf6" stroke="#17191c" stroke-width="1.4"/></svg>',
};

/** Paper and ink over OpenFreeMap's positron style: quiet land, pale water, roads as hairlines. */
function restyle(map: MlMap) {
  for (const l of map.getStyle().layers ?? []) {
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#f3f4ef');
      else if (l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', /water/.test(l.id) ? '#dbe5e1' : /building/.test(l.id) ? '#e4e7df' : '#eceee7');
      else if (l.type === 'line') map.setPaintProperty(l.id, 'line-color', /water/.test(l.id) ? '#cfdcd7' : /(motorway|trunk|primary)/.test(l.id) ? '#9fa8a3' : /boundary/.test(l.id) ? '#b9c0ba' : '#c7cdc6');
      else if (l.type === 'symbol') { map.setPaintProperty(l.id, 'text-color', '#41474e'); map.setPaintProperty(l.id, 'text-halo-color', '#f9faf6'); }
    } catch { /* a layer without that property */ }
  }
}

export function Cluster() {
  const shedId = activeSetup().shed;
  const town = TOWNS[shedId];
  const sheds = useMemo(() => buildCluster(shedId), [shedId]);
  const [sel, setSel] = useState<string>(sheds[0]?.id ?? '');
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'offline'>('loading');
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, Marker>());
  const reduced = useReducedMotion();
  const setSetup = useNaadi((s) => s.setSetup);
  const router = useRouter();

  useEffect(() => {
    let gone = false;
    const pins = markers.current;
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        if (gone || !host.current) return;
        // the tile worker is served from public/ (see scripts/copy-map-worker.mjs)
        ml.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
        const m = new ml.Map({ container: host.current, style: 'https://tiles.openfreemap.org/styles/positron', center: town.center, zoom: 12.4, attributionControl: { compact: true }, cooperativeGestures: false });
        map.current = m;
        m.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
        const fail = window.setTimeout(() => { if (!m.loaded()) setMapState('offline'); }, 9000);
        m.on('error', () => { if (!m.loaded()) setMapState('offline'); });
        m.on('load', () => {
          window.clearTimeout(fail);
          restyle(m);
          for (const s of sheds) {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = `cl-pin is-${s.state}`;
            el.setAttribute('aria-label', `${s.name}: ${s.state === 'act' ? 'act' : s.state === 'watch' ? 'watch' : 'normal'}, ${s.cause}`);
            el.innerHTML = `${SHAPE[s.state] ?? SHAPE.normal}<span>${s.id.slice(1)}</span>`;
            el.addEventListener('click', () => setSel(s.id));
            pins.set(s.id, new ml.Marker({ element: el, anchor: 'center' }).setLngLat([s.lng, s.lat]).addTo(m));
          }
          setMapState('ready');
        });
      } catch {
        if (!gone) setMapState('offline');
      }
    })();
    return () => { gone = true; map.current?.remove(); map.current = null; pins.clear(); };
  }, [sheds, town]);

  // the selected shed: its pin raised, the map brought to it
  useEffect(() => {
    for (const [id, mk] of markers.current) mk.getElement().classList.toggle('is-sel', id === sel);
    const s = sheds.find((x) => x.id === sel);
    if (s && map.current && mapState === 'ready') map.current.easeTo({ center: [s.lng, s.lat], zoom: Math.max(map.current.getZoom(), 13.2), duration: reduced ? 0 : 700 });
  }, [sel, sheds, mapState, reduced]);

  const act = sheds.filter((s) => s.state === 'act').length, watch = sheds.filter((s) => s.state === 'watch').length;
  const stake = sheds.reduce((a, s) => a + s.saving, 0);
  // the setup bar rewrites the address when the setup changes, so the move waits for that to settle
  const open = (s: ClusterShed) => { setSetup(s.setup); window.setTimeout(() => router.push('/floor'), 0); };

  return (
    <section className="view-cluster" aria-labelledby="cl-title">
      <div className="region cl-head">
        <div>
          <h1 id="cl-title">{town.town}: {sheds.length} {SHEDS[shedId].label.toLowerCase()}s, one technician</h1>
          <p className="sub">Every pin is a shed of its own, run through NAADI with its own fault or none, wear, power, floor, order book and sensor kit. The list is the technician&apos;s week: the sheds where waiting costs most come first. Change the kind of shed in the setup row to see another town. Sheds, positions and readings are synthetic.</p>
        </div>
        <dl className="cl-stats">
          <div><dt>sheds to act on this week</dt><dd><Count className="num-xl" value={act} format={(v) => String(Math.round(v))} /></dd></div>
          <div><dt>sheds to watch</dt><dd><Count className="num-xl" value={watch} format={(v) => String(Math.round(v))} /></dd></div>
          <div><dt>saved if every repair goes into its best window</dt><dd><Count className="num-xl" value={stake} format={inr} /></dd></div>
        </dl>
      </div>
      <div className="cl-grid">
        <div className="region cl-map-wrap">
          <div className="cl-map" ref={host} aria-label={`Map of ${town.town} with ${sheds.length} sheds`} />
          {mapState === 'offline' && <OfflineMap sheds={sheds} sel={sel} onSel={setSel} />}
          {mapState === 'loading' && <p className="cl-map-note" role="status">Loading the map of {town.town}…</p>}
          <ul className="legend cl-legend">
            <li><StatusIcon state="act" />Act this week</li><li><StatusIcon state="watch" />Watch</li><li><StatusIcon state="normal" />Nothing to repair</li>
            <li className="cl-credit">{mapState === 'offline' ? 'No map tiles without signal: positions drawn on paper.' : 'Map: OpenFreeMap, OpenStreetMap contributors.'}</li>
          </ul>
        </div>
        <aside className="region cl-week">
          <h2>The technician&apos;s week</h2>
          <ol className="cl-list">
            {sheds.map((s, i) => (
              <li key={s.id} className={s.id === sel ? 'is-sel' : undefined}>
                <button type="button" className="cl-row" onClick={() => setSel(s.id)} aria-pressed={s.id === sel}>
                  <span className="cl-rank mono">{String(i + 1).padStart(2, '0')}</span>
                  <StatusIcon state={s.state} />
                  <span className="cl-main">
                    <strong>{s.name}</strong>
                    <span>{s.state === 'normal' ? 'Nothing to repair' : `${s.hero} · ${s.cause}${s.p !== null ? ` ${(s.p * 100).toFixed(0)}%` : ''}`}</span>
                  </span>
                  <span className="cl-money mono">{s.saving > 0 ? inr(s.saving) : '—'}</span>
                </button>
                {s.id === sel && (
                  <div className="cl-detail">
                    <p>{s.counts.act ? `${s.counts.act} machine${s.counts.act > 1 ? 's' : ''} to act on` : 'No machine to act on'}{s.counts.watch ? `, ${s.counts.watch} to watch` : ''}, of {s.counts.machines}.{s.p50 !== null ? ` ${s.hero}: about ${s.p50.toFixed(1)} days left.` : ''}{s.window ? ` Best window: ${s.window}, about ${inr(s.expected!)}.` : ''}</p>
                    <button type="button" className="btn primary" onClick={() => open(s)}>Open this shed<Icon name="right" /></button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </aside>
      </div>
    </section>
  );
}

/** Without signal: the same positions on paper, with the same shapes. */
function OfflineMap({ sheds, sel, onSel }: { sheds: ClusterShed[]; sel: string; onSel: (id: string) => void }) {
  const xs = sheds.map((s) => s.lng), ys = sheds.map((s) => s.lat);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = (v: number) => Math.round(40 + ((v - x0) / (x1 - x0 || 1)) * 720), Y = (v: number) => Math.round(40 + (1 - (v - y0) / (y1 - y0 || 1)) * 420);
  return (
    <svg className="cl-offline" viewBox="0 0 800 500" role="img" aria-label="Shed positions, drawn without map tiles">
      {sheds.map((s) => (
        <g key={s.id} transform={`translate(${X(s.lng)} ${Y(s.lat)})`} onClick={() => onSel(s.id)} style={{ cursor: 'pointer' }}>
          {s.state === 'act' ? <circle r={s.id === sel ? 11 : 8} fill="#c8372a" stroke="#17191c" /> : s.state === 'watch' ? <path d="M0 -9 9 7H-9Z" fill="#d99a00" stroke="#17191c" /> : <rect x={-6} y={-6} width={12} height={12} fill="#f9faf6" stroke="#17191c" />}
          <text x={12} y={4} className="t-cap">{s.id.slice(1)}</text>
        </g>
      ))}
    </svg>
  );
}
