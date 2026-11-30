// The envelope waterfall: every scored card's envelope spectrum, oldest at the back, newest at
// the front, drawn as ink ridgelines on point paper. Each ridge is a paper-coloured strip that
// hides the ridges behind it, with an ink line along its top: a drawing, not a lit terrain. The
// fault family's cursors run along the floor in vermilion, so the ridge that rises out of the
// noise day by day stands on its own frequency. Renders on demand (orbit, resize, replay), not
// every frame.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface FallRow {
  /** card index, 0-based */
  k: number;
  /** dB per column, or null when the machine was off on that card */
  db: Float32Array | null;
  state: 'normal' | 'watch' | 'act' | 'off';
}
export interface FallData { rows: FallRow[]; fmax: number; cols: number; cursors: { hz: number; label: string }[]; db0: number; db1: number }
export interface FallHover { k: number; hz: number; db: number | null; x: number; y: number }
export interface FallLabel { label: string; x: number; y: number; visible: boolean; tick?: boolean }

const W = 9, D = 6.4, H = 1.25;
const HOME = new THREE.Vector3(0.9, 7.6, 12.6), TARGET = new THREE.Vector3(0, 0, 0.95);
const INK = 0x17191c, PAPER = 0xf9faf6, GRID = 0x406c62, ACT = 0xc8372a, WATCH = 0xd99a00, OFF = 0xb8bdb5;

export class Waterfall {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private rows: { k: number; fill: THREE.Mesh | null; line: THREE.Line; tab: THREE.Mesh; mat: THREE.LineBasicMaterial }[] = [];
  private ro: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private disposed = false;
  private frame = 0;
  private k = 0;
  private cursorEnds: { label: string; p: THREE.Vector3; tick?: boolean }[] = [];
  onLabels: ((l: FallLabel[]) => void) | null = null;

  constructor(private host: HTMLElement, private data: FallData, reduced: boolean) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setClearColor(0xf3f4ef, 1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(r.domElement);
    this.renderer = r;
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    this.camera.position.copy(HOME);
    const c = new OrbitControls(this.camera, r.domElement);
    c.target.copy(TARGET);
    c.enablePan = false;
    c.enableDamping = !reduced;
    c.dampingFactor = 0.12;
    c.minDistance = 6;
    c.maxDistance = 20;
    c.minPolarAngle = 0.35;
    c.maxPolarAngle = 1.42;
    c.minAzimuthAngle = -1.1;
    c.maxAzimuthAngle = 1.1;
    c.addEventListener('change', () => this.request());
    this.controls = c;
    this.build();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  private x(hz: number) { return -W / 2 + (hz / this.data.fmax) * W; }
  private z(k: number, n: number) { return -D / 2 + (n > 1 ? k / (n - 1) : 0) * D; }
  private y(db: number) { const { db0, db1 } = this.data; return (Math.max(0, Math.min(1, (db - db0) / (db1 - db0)))) * H; }

  private build() {
    const { rows, cols, fmax, cursors } = this.data;
    const n = rows.length;
    // the floor: point paper, a line every 10 Hz (bold every 50) and every card (bold every day)
    const fine: number[] = [], bold: number[] = [];
    for (let f = 0; f <= fmax + 1e-6; f += 10) (f % 50 ? fine : bold).push(this.x(f), 0, -D / 2 - 0.15, this.x(f), 0, D / 2 + 0.15);
    for (let k = 0; k < n; k++) (k % 4 ? fine : bold).push(-W / 2, 0, this.z(k, n), W / 2, 0, this.z(k, n));
    const seg = (pts: number[], opacity: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: GRID, transparent: true, opacity }));
    };
    this.scene.add(seg(fine, 0.14), seg(bold, 0.32));
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.6, D + 0.6), new THREE.MeshBasicMaterial({ color: 0xf3f4ef }));
    paper.rotation.x = -Math.PI / 2;
    paper.position.y = -0.002;
    this.scene.add(paper);

    // frequency ticks along the front edge
    for (let f = 0; f <= fmax; f += 100) this.cursorEnds.push({ label: `${f} Hz`, p: new THREE.Vector3(this.x(f), 0, D / 2 + 1.05), tick: true });
    // the fault family's cursors along the floor, and a short post at the front to label
    for (const c of cursors) {
      if (c.hz > fmax) continue;
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(this.x(c.hz), 0.002, -D / 2 - 0.15), new THREE.Vector3(this.x(c.hz), 0.002, D / 2 + 0.35)]);
      const l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: ACT, dashSize: 0.12, gapSize: 0.08, transparent: true, opacity: 0.85 }));
      l.computeLineDistances();
      this.scene.add(l);
      this.cursorEnds.push({ label: c.label, p: new THREE.Vector3(this.x(c.hz), 0, D / 2 + 0.55) });
    }

    // the ridges, back to front
    const tabGeo = new THREE.PlaneGeometry(0.22, 0.09);
    rows.forEach((row) => {
      const z = this.z(row.k, n);
      const pts: THREE.Vector3[] = [];
      let fill: THREE.Mesh | null = null;
      if (row.db) {
        const pos = new Float32Array(cols * 2 * 3), idx: number[] = [];
        for (let i = 0; i < cols; i++) {
          const x = this.x((i / (cols - 1)) * fmax), y = this.y(row.db[i]);
          pos.set([x, 0, z, x, y, z], i * 6);
          pts.push(new THREE.Vector3(x, y, z + 0.001));
          if (i) { const a = (i - 1) * 2, b = i * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setIndex(idx);
        fill = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PAPER, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        fill.userData.k = row.k;
        this.scene.add(fill);
      } else {
        pts.push(new THREE.Vector3(-W / 2, 0.004, z), new THREE.Vector3(W / 2, 0.004, z));
      }
      const mat = new THREE.LineBasicMaterial({ color: row.db ? INK : OFF, transparent: true, opacity: row.db ? 0.6 : 0.5 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat);
      this.scene.add(line);
      // the card's state as a painted tab at the left edge, as on the channel chain
      const tab = new THREE.Mesh(tabGeo, new THREE.MeshBasicMaterial({ color: row.state === 'act' ? ACT : row.state === 'watch' ? WATCH : row.state === 'off' ? OFF : 0xe2e6dd, side: THREE.DoubleSide }));
      tab.rotation.x = -Math.PI / 2;
      tab.position.set(-W / 2 - 0.2, 0.003, z);
      this.scene.add(tab);
      this.rows.push({ k: row.k, fill, line, tab, mat });
    });
  }

  /** Show the cards up to k (the case file's replay), the card at k drawn in full ink. */
  setK(k: number) {
    this.k = k;
    let cur = -1;
    for (const r of this.rows) if (r.k <= k && r.fill) cur = r.k;
    for (const r of this.rows) {
      const shown = r.k <= k;
      r.line.visible = shown;
      r.tab.visible = shown;
      if (r.fill) r.fill.visible = shown;
      // older cards fade back a little, so the newest ridges read first
      if (r.fill) { r.mat.opacity = r.k === cur ? 1 : 0.3 + 0.4 * (r.k / Math.max(1, cur)); r.mat.color.setHex(INK); }
    }
    const curRow = this.rows.find((r) => r.k === cur);
    if (curRow) curRow.mat.color.setHex(ACT);
    this.request();
  }

  /** The card and frequency under the pointer, or null. */
  pick(clientX: number, clientY: number): FallHover | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const fills = this.rows.filter((r) => r.fill && r.fill.visible).map((r) => r.fill!);
    const hit = this.raycaster.intersectObjects(fills, false)[0];
    if (!hit) return null;
    const k = hit.object.userData.k as number;
    const hz = Math.max(0, Math.min(this.data.fmax, ((hit.point.x + W / 2) / W) * this.data.fmax));
    const row = this.data.rows.find((r) => r.k === k);
    const i = Math.round((hz / this.data.fmax) * (this.data.cols - 1));
    return { k, hz, db: row?.db ? row.db[i] : null, x: clientX - rect.left, y: clientY - rect.top };
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    // narrow screens: step back so the whole sheet stays in view
    this.camera.fov = w < 600 ? 40 : w < 900 ? 32 : 28;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  private request() {
    if (this.frame || this.disposed) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const moving = this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.emitLabels();
      if (moving) this.request();
    });
  }

  private emitLabels() {
    if (!this.onLabels) return;
    const w = this.host.clientWidth, h = this.host.clientHeight;
    this.onLabels(this.cursorEnds.map(({ label, p, tick }) => {
      const s = p.clone().project(this.camera);
      return { label, tick, x: ((s.x + 1) / 2) * w, y: ((1 - s.y) / 2) * h, visible: s.z < 1 && s.x > -1 && s.x < 1 && s.y > -1 && s.y < 1 };
    }));
  }

  /** Back to the opening view. */
  home() { this.camera.position.copy(HOME); this.controls.target.copy(TARGET); this.request(); }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  get current() { return this.k; }
}
