// The repair bench: the hero machine's motor, built to come apart, on the same point paper as the
// shed. Every part is its own object with a home; a step is a pose (where each part is, what is
// hidden, which parts the step acts on) and the bench tweens from one pose to the next. Removed
// parts are laid out on a cloth in front, in the order they came off, the way a careful mistri
// does it. The removed bearing is drawn as NAADI predicted it. Renders on demand.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type PartId =
  | 'base' | 'feet' | 'frame' | 'tbox' | 'deShield' | 'deBolts' | 'ndeShield' | 'cowl' | 'fan' | 'rotor'
  | 'deBearing' | 'ndeBearing' | 'newBearing' | 'pulley' | 'belt' | 'drivenPulley' | 'guard' | 'kit'
  | 'isolator' | 'lock' | 'puller' | 'heater' | 'straightedge' | 'spanner';

export type Damage = 'outer' | 'inner' | 'dry' | 'none';

/** Where a part sits in a pose. Unlisted parts keep their place from the step before. */
export interface PartPose { p?: [number, number, number]; r?: [number, number, number]; v?: boolean; via?: [number, number, number]; open?: boolean; on?: boolean }
export interface Pose { parts: Partial<Record<PartId, PartPose | 'home'>>; focus: PartId[]; cam: { pos: [number, number, number]; target: [number, number, number] }; glow?: boolean; spin?: PartId[]; led?: 'act' | 'quiet' }

export interface HoverInfo { id: PartId; x: number; y: number }

// ------------------------------------------------------------------ geometry (metres)
const R = 0.11, HALF = 0.12;                      // frame radius, half its length
const XDE = 0.138, XNDE = -0.138;                 // the two end shields and bearings
const XPUL = 0.25, RPUL = 0.045;                  // motor pulley on the shaft end
const DRIVEN: [number, number, number] = [XPUL, 0.62, 0]; const RDRIVEN = 0.12;
const FLOOR = -0.165;
const ROTOR_OUT: [number, number, number] = [0.02, FLOOR + 0.089, 0.42];   // the rotor lying on the cloth
const ROTOR_DRAWN: [number, number, number] = [0.36, 0, 0];               // drawn out along its axis first
const ROUND = (i: number, lift = 0): [number, number, number] => [-0.33 + i * 0.27, FLOOR + 0.012 + lift, 0.8];
const SMALL = (i: number, lift = 0): [number, number, number] => [0.44 + i * 0.14, FLOOR + 0.012 + lift, 0.6];
const FLAT: [number, number, number] = [0, 0, Math.PI / 2];
const INSPECT: [number, number, number] = [0.52, FLOOR + 0.052, 0.86];

const COL = { motor: 0x46525c, fin: 0x3d4851, steel: 0xb8bec3, dark: 0x2a2c2e, base: 0x59626a, cloth: 0xece9df, wall: 0xd4d5ce, box: 0x8b949b, tag: 0xc8372a, heater: 0x55635b, kit: 0x17191c, brass: 0xa08a52 };

const PART_INFO: Record<PartId, { name: string; detail: string }> = {
  base: { name: 'Motor base', detail: 'Cast base bolted to the floor' },
  feet: { name: 'Foot bolts', detail: 'Hold the motor to its base; loose ones rattle at shaft harmonics' },
  frame: { name: 'Motor frame', detail: 'Finned cast frame around the stator' },
  tbox: { name: 'Terminal box', detail: 'Supply cable in; isolate before opening' },
  deShield: { name: 'Drive-end shield', detail: 'Carries the drive-end bearing' },
  deBolts: { name: 'Shield bolts', detail: 'Four bolts; loosen across, not round' },
  ndeShield: { name: 'Non-drive-end shield', detail: 'Carries the second bearing' },
  cowl: { name: 'Fan cowl', detail: 'Guards the cooling fan' },
  fan: { name: 'Cooling fan', detail: 'Lint on the blades unbalances it' },
  rotor: { name: 'Rotor and shaft', detail: 'Draw it out straight, never dragging on the stator' },
  deBearing: { name: 'Drive-end bearing (old)', detail: 'The one NAADI flagged' },
  ndeBearing: { name: 'Non-drive-end bearing', detail: 'Check it turns smooth while the motor is open' },
  newBearing: { name: 'New bearing', detail: 'Same number as on the old one; sealed, greased for life' },
  pulley: { name: 'Motor pulley', detail: 'V-groove; keyed to the shaft' },
  belt: { name: 'V-belt', detail: 'Drives the machine' },
  drivenPulley: { name: 'Machine pulley', detail: 'The driven side of the belt' },
  guard: { name: 'Belt guard', detail: 'Back on before the power is' },
  kit: { name: 'NAADI kit', detail: 'Clip-on sensor on the drive-end housing; refit where it sat' },
  isolator: { name: 'Isolator', detail: 'Off, locked and tagged before any work' },
  lock: { name: 'Lock and tag', detail: 'Only the person who put it on takes it off' },
  puller: { name: 'Three-jaw puller', detail: 'Pulls on the inner ring, never through the balls' },
  heater: { name: 'Induction heater', detail: 'Expands the bearing so it slides on without force' },
  straightedge: { name: 'Straightedge', detail: 'Laid across both pulley faces to check alignment' },
  spanner: { name: 'Spanner', detail: 'For the foot bolts' },
};
export const partInfo = (id: PartId) => PART_INFO[id];

// ------------------------------------------------------------------ the poses
const camWide = { pos: [0.85, 0.62, 1.25] as [number, number, number], target: [0.04, 0.12, 0.12] as [number, number, number] };
const camCloth = { pos: [0.3, 1.0, 1.7] as [number, number, number], target: [0.14, -0.09, 0.58] as [number, number, number] };
const out = (p: [number, number, number], d: [number, number, number]): [number, number, number] => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
const rotorOff = (x: number): [number, number, number] => [ROTOR_OUT[0] + x, ROTOR_OUT[1], ROTOR_OUT[2]];

export const POSES: Record<string, Pose> = {
  start: { parts: {}, focus: [], cam: camWide, led: 'act' },
  lockout: { parts: { isolator: { on: false }, lock: { v: true } }, focus: ['isolator', 'lock'], cam: { pos: [0.35, 0.5, 1.05], target: [-0.25, 0.1, -0.12] } },
  guard: { parts: { guard: { p: [XPUL + 0.25, 0.25, 0.45], v: false, via: [XPUL + 0.1, 0.2, 0.25] } }, focus: ['guard'], cam: camWide },
  belt: { parts: { belt: { p: [XPUL + 0.18, 0.31, 0.2], v: false } }, focus: ['belt'], cam: { pos: [0.75, 0.5, 0.8], target: [0.2, 0.25, 0] } },
  pulley: { parts: { pulley: { p: SMALL(0, 0.02), r: FLAT, via: [XPUL + 0.16, 0, 0] }, puller: { v: true, p: [XPUL + 0.075, 0, 0] } }, focus: ['pulley', 'puller'], cam: { pos: [0.62, 0.22, 0.45], target: [0.22, 0, 0] } },
  kit: { parts: { puller: { v: false, p: [0.7, 0.2, 0.3] }, kit: { p: SMALL(1), via: [XDE, R + 0.12, 0.12] } }, focus: ['kit'], cam: { pos: [0.5, 0.42, 0.55], target: [XDE, 0.08, 0] } },
  fan: { parts: { cowl: { p: ROUND(0, 0.035), r: FLAT, via: [-0.42, 0, 0] }, fan: { p: ROUND(1, 0.004), r: FLAT, via: [-0.36, 0, 0] } }, focus: ['cowl', 'fan'], cam: { pos: [-0.75, 0.38, 0.75], target: [-0.15, 0, 0.1] } },
  shield: { parts: { deBolts: { p: SMALL(2, 0.0), via: [XDE + 0.1, 0, 0] }, deShield: { p: ROUND(2, 0.002), r: FLAT, via: [XDE + 0.22, 0, 0] } }, focus: ['deBolts', 'deShield'], cam: { pos: [0.7, 0.35, 0.7], target: [0.12, 0, 0.1] }, spin: ['deBolts'] },
  rotor: { parts: { rotor: { p: ROTOR_OUT, via: ROTOR_DRAWN }, deBearing: { p: rotorOff(XDE), via: out(ROTOR_DRAWN, [XDE, 0, 0]) }, ndeBearing: { p: rotorOff(XNDE), via: out(ROTOR_DRAWN, [XNDE, 0, 0]) } }, focus: ['rotor'], cam: camCloth },
  pull: { parts: { puller: { v: true, p: rotorOff(XDE + 0.14), r: [0, 0, 0] }, deBearing: { p: rotorOff(XDE + 0.16) } }, focus: ['deBearing', 'puller'], cam: { pos: [0.55, 0.25, 0.85], target: [0.17, -0.07, 0.42] } },
  inspect: { parts: { puller: { v: false, p: [0.7, 0.2, 0.3] }, deBearing: { p: INSPECT, r: [0, Math.PI / 2, 0], open: true } }, focus: ['deBearing'], cam: { pos: [INSPECT[0] + 0.02, INSPECT[1] + 0.05, INSPECT[2] + 0.17], target: INSPECT } },
  heat: { parts: { heater: { v: true }, newBearing: { v: true, p: [0.62, FLOOR + 0.13, 0.25] } }, focus: ['heater', 'newBearing'], cam: { pos: [0.95, 0.25, 0.75], target: [0.6, -0.05, 0.25] }, glow: true },
  fit: { parts: { newBearing: { p: rotorOff(XDE), via: rotorOff(XDE + 0.2) } }, focus: ['newBearing', 'rotor'], cam: { pos: [0.5, 0.25, 0.85], target: [0.12, -0.07, 0.42] } },
  refit: { parts: { rotor: { p: [0, 0, 0], via: ROTOR_DRAWN }, newBearing: { p: [XDE, 0, 0], via: out(ROTOR_DRAWN, [XDE, 0, 0]) }, ndeBearing: { p: [XNDE, 0, 0], via: out(ROTOR_DRAWN, [XNDE, 0, 0]) }, deShield: 'home', deBolts: 'home', fan: 'home', cowl: 'home', heater: { v: false } }, focus: ['rotor', 'deShield', 'deBolts'], cam: camWide, spin: ['deBolts'] },
  drive: { parts: { pulley: 'home', kit: 'home', belt: 'home', straightedge: { v: true } }, focus: ['pulley', 'belt', 'straightedge', 'kit'], cam: { pos: [0.72, 0.42, 1.0], target: [XPUL - 0.04, 0.26, 0] } },
  run: { parts: { straightedge: { v: false }, guard: 'home', lock: { v: false }, isolator: { on: true } }, focus: ['guard', 'isolator', 'kit'], cam: camWide, led: 'quiet' },
  // drive-train jobs
  clean: { parts: { cowl: { p: ROUND(0, 0.035), r: FLAT, via: [-0.42, 0, 0] } }, focus: ['fan', 'pulley'], cam: { pos: [-0.1, 0.35, 0.8], target: [0, 0, 0] } },
  balance: { parts: { cowl: 'home' }, focus: ['pulley'], cam: { pos: [0.6, 0.2, 0.45], target: [XPUL, 0, 0] } },
  loosen: { parts: { feet: { p: [0, 0.012, 0] }, spanner: { v: true } }, focus: ['feet', 'spanner'], cam: { pos: [0.55, 0.12, 0.62], target: [0.05, FLOOR + 0.03, 0.06] }, spin: ['feet'] },
  align: { parts: { straightedge: { v: true }, belt: { p: [XPUL + 0.18, 0.31, 0.2], v: false } }, focus: ['straightedge', 'pulley', 'drivenPulley'], cam: { pos: [0.72, 0.42, 1.0], target: [XPUL - 0.04, 0.26, 0] } },
  tension: { parts: { belt: 'home', straightedge: { v: false } }, focus: ['belt'], cam: { pos: [0.75, 0.5, 0.8], target: [0.2, 0.25, 0] } },
  torque: { parts: { feet: 'home', spanner: { v: true } }, focus: ['feet', 'base'], cam: { pos: [0.55, 0.12, 0.62], target: [0.05, FLOOR + 0.03, 0.06] }, spin: ['feet'] },
  base: { parts: { spanner: { v: false } }, focus: ['base', 'feet'], cam: { pos: [-0.2, 0.2, 0.7], target: [0, FLOOR + 0.02, 0] } },
};

interface Part { id: PartId; obj: THREE.Object3D; home: { p: THREE.Vector3; r: THREE.Euler; v: boolean }; edges: THREE.LineSegments[]; mats: THREE.Material[] }
interface Tween { part: Part; from: THREE.Vector3; via: THREE.Vector3 | null; to: THREE.Vector3; rFrom: THREE.Quaternion; rTo: THREE.Quaternion; oFrom: number; oTo: number; hideAtEnd: boolean }

export class Bench {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.02, 30);
  private controls: OrbitControls;
  private parts = new Map<PartId, Part>();
  private pickables: THREE.Object3D[] = [];
  private ro: ResizeObserver;
  private raf = 0;
  /** Called when the browser takes the GL context away, and when it gives it back. */
  onContextLost?: () => void;
  onContextRestored?: () => void;
  private disposed = false;
  private tweens: Tween[] = [];
  private t0 = 0;
  private dur = 1100;
  private camFrom = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  private camTo = { pos: new THREE.Vector3(), target: new THREE.Vector3() };
  private camT = 1;
  private spin: PartId[] = [];
  private glow = 0;
  private glowOn = false;
  private led!: THREE.MeshStandardMaterial;
  private handle!: THREE.Object3D;
  private heatMat!: THREE.MeshStandardMaterial;
  private ray = new THREE.Raycaster();

  constructor(private host: HTMLElement, private damage: Damage, private bearingName: string, private reduced: boolean) {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.setClearColor(0xf3f4ef, 1);
    host.appendChild(r.domElement);
    // a phone drops the GL context under memory pressure: stop drawing and tell the page,
    // which offers a reload; three.js re-uploads everything if the browser gives it back
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.raf = 0; this.onContextLost?.(); });
    r.domElement.addEventListener('webglcontextrestored', () => { this.request(); this.onContextRestored?.(); });
    this.r = r;
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d9d0, 1.1));
    const sun = new THREE.DirectionalLight(0xfffaf0, 2.1);
    sun.position.set(0.8, 1.6, 1.0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -1; sun.shadow.camera.right = 1; sun.shadow.camera.top = 1.2; sun.shadow.camera.bottom = -1;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);

    this.camera.position.set(...camWide.pos);
    const c = new OrbitControls(this.camera, r.domElement);
    c.target.set(...camWide.target);
    c.enableDamping = !reduced;
    c.dampingFactor = 0.1;
    // the arrow keys pan the bench when its frame has keyboard focus
    c.listenToKeyEvents(host);
    c.minDistance = 0.25;
    c.maxDistance = 3.2;
    c.maxPolarAngle = 1.5;
    c.addEventListener('change', () => this.request());
    this.controls = c;

    this.build();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
  }

  // ---------------------------------------------------------------- materials and helpers
  private mat(c: number, o: THREE.MeshStandardMaterialParameters = {}) { return new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0.08, ...o }); }
  private steel() { return this.mat(COL.steel, { roughness: 0.32, metalness: 0.75 }); }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, at?: [number, number, number], rot?: [number, number, number]) {
    const x = new THREE.Mesh(g, m);
    x.castShadow = true;
    x.receiveShadow = true;
    if (at) x.position.set(...at);
    if (rot) x.rotation.set(...rot);
    return x;
  }
  /** A cylinder whose axis runs along X. */
  private cylX(r: number, len: number, m: THREE.Material, at: [number, number, number] = [0, 0, 0], seg = 40, open = false) {
    return this.mesh(new THREE.CylinderGeometry(r, r, len, seg, 1, open), m, at, [0, 0, Math.PI / 2]);
  }
  /** A ring (tube with thickness) along X, from a lathe profile. */
  private ringX(r0: number, r1: number, w: number, m: THREE.Material, at: [number, number, number] = [0, 0, 0]) {
    const pts = [new THREE.Vector2(r0, -w / 2), new THREE.Vector2(r1, -w / 2), new THREE.Vector2(r1, w / 2), new THREE.Vector2(r0, w / 2), new THREE.Vector2(r0, -w / 2)];
    return this.mesh(new THREE.LatheGeometry(pts, 48), m, at, [0, 0, -Math.PI / 2]);
  }

  private add(id: PartId, obj: THREE.Object3D, visible = true) {
    obj.visible = visible;
    obj.userData.part = id;
    this.scene.add(obj);
    const mats: THREE.Material[] = [];
    const edges: THREE.LineSegments[] = [];
    const lineMat = new THREE.LineBasicMaterial({ color: 0xc8372a, transparent: true, opacity: 0.9 });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.userData.part = id;
      this.pickables.push(m);
      const ms = Array.isArray(m.material) ? m.material : [m.material];
      ms.forEach((x) => { x.transparent = true; mats.push(x); });
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 32), lineMat);
      e.visible = false;
      e.raycast = () => {};
      m.add(e);
      edges.push(e);
    });
    this.parts.set(id, { id, obj, home: { p: obj.position.clone(), r: obj.rotation.clone(), v: visible }, edges, mats });
  }

  // ---------------------------------------------------------------- the bearing
  private bearing(damage: Damage | 'new') {
    const g = new THREE.Group();
    const od = 0.026, id = 0.0125, w = 0.015, pitch = 0.0195, ball = 0.004;
    const ringMat = damage === 'dry' ? this.mat(0x8a6f4e, { roughness: 0.55, metalness: 0.6 }) : this.steel();
    const outer = this.ringX(pitch + ball * 0.85, od, w, ringMat);
    const inner = this.ringX(id, pitch - ball * 0.85, w, ringMat);
    g.add(outer, inner);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      g.add(this.mesh(new THREE.SphereGeometry(ball, 16, 12), this.mat(damage === 'dry' ? 0x6f5a40 : 0xd9dde0, { roughness: 0.2, metalness: 0.85 }), [0, Math.cos(a) * pitch, Math.sin(a) * pitch]));
    }
    // the seals: one each side; taken off at inspection
    for (const s of [-1, 1]) {
      const seal = this.ringX(pitch - ball, pitch + ball, 0.0012, this.mat(damage === 'new' ? 0x2d6a8f : 0x2a2c2e, { roughness: 0.6 }), [s * (w / 2 + 0.0005), 0, 0]);
      seal.name = 'seal';
      g.add(seal);
    }
    // the spall NAADI predicted: a dark pit in the load zone of the outer race, or on the inner race
    if (damage === 'outer' || damage === 'inner') {
      const pit = new THREE.Group();
      const m = this.mat(0x141516, { roughness: 1, metalness: 0 });
      const r0 = damage === 'outer' ? pitch + ball * 0.85 + 0.0002 : pitch - ball * 0.85 - 0.0002;
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i - 3) * 0.035 + (i % 2 ? 0.006 : -0.004); // 6 o'clock: the load zone
        const s = 0.0016 + (i % 3) * 0.0006;
        pit.add(this.mesh(new THREE.BoxGeometry(w * (0.45 + (i % 2) * 0.2), s, s), m, [((i % 3) - 1) * 0.0015, Math.cos(a) * r0, Math.sin(a) * r0]));
      }
      g.add(pit);
    }
    return g;
  }

  // ---------------------------------------------------------------- the bench
  private build() {
    const s = this.scene;
    // point paper floor, as in the shed
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const x = cv.getContext('2d')!;
    x.fillStyle = '#f3f4ef'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i <= 512; i += 16) { x.strokeStyle = i % 128 ? 'rgba(64,108,98,.12)' : 'rgba(64,108,98,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(i + 0.5, 0); x.lineTo(i + 0.5, 512); x.moveTo(0, i + 0.5); x.lineTo(512, i + 0.5); x.stroke(); }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    tex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR;
    s.add(floor);
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.ShadowMaterial({ opacity: 0.16 }));
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.y = FLOOR + 0.001;
    catcher.receiveShadow = true;
    s.add(catcher);
    // the cloth the parts are laid on, and the wall behind with the isolator
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.78), this.mat(COL.cloth, { roughness: 0.95 }));
    cloth.rotation.x = -Math.PI / 2;
    cloth.position.set(0.2, FLOOR + 0.003, 0.62);
    cloth.receiveShadow = true;
    s.add(cloth);
    const vb = this.mesh(new THREE.BoxGeometry(0.05, 0.024, 0.03), this.mat(0x8b949b, { metalness: 0.5, roughness: 0.4 }), [INSPECT[0], FLOOR + 0.012, INSPECT[2]]);
    s.add(vb);
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4), this.mat(COL.wall, { roughness: 0.95 }));
    wall.position.set(0, 0.5, -0.36);
    wall.receiveShadow = true;
    s.add(wall);

    // base and feet
    const base = new THREE.Group();
    base.add(this.mesh(new THREE.BoxGeometry(0.34, 0.03, 0.24), this.mat(COL.base), [0, FLOOR + 0.015, 0]));
    base.add(this.mesh(new THREE.BoxGeometry(0.2, 0.05, 0.18), this.mat(COL.motor), [0, -R + 0.005, 0]));
    this.add('base', base);
    const feet = new THREE.Group();
    for (const [fx, fz] of [[-0.12, -0.09], [0.12, -0.09], [-0.12, 0.09], [0.12, 0.09]]) {
      feet.add(this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 6), this.steel(), [fx, FLOOR + 0.04, fz]));
      feet.add(this.mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.008, 6), this.steel(), [fx, FLOOR + 0.034, fz]));
    }
    this.add('feet', feet);

    // the frame with its fins and the terminal box
    const frame = new THREE.Group();
    frame.add(this.cylX(R, HALF * 2, this.mat(COL.motor, { roughness: 0.6 })));
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      if (Math.abs(Math.sin(a) + 1) < 0.25) continue; // none under the foot
      const fin = this.mesh(new THREE.BoxGeometry(HALF * 1.9, 0.016, 0.004), this.mat(COL.fin), [0, Math.sin(a) * (R + 0.007), Math.cos(a) * (R + 0.007)], [a, 0, 0]);
      frame.add(fin);
    }
    this.add('frame', frame);
    const tbox = new THREE.Group();
    tbox.add(this.mesh(new THREE.BoxGeometry(0.07, 0.04, 0.06), this.mat(COL.motor), [0, 0, 0]));
    tbox.add(this.mesh(new THREE.BoxGeometry(0.074, 0.006, 0.064), this.mat(COL.fin), [0, 0.022, 0]));
    tbox.position.set(-0.02, R + 0.025, 0);
    this.add('tbox', tbox);

    // end shields, bolts, fan and cowl
    const shield = (sx: number) => {
      const g = new THREE.Group();
      g.add(this.cylX(R * 0.98, 0.028, this.mat(COL.motor, { roughness: 0.55 })));
      g.add(this.cylX(0.04, 0.03, this.mat(COL.fin), [sx * 0.022, 0, 0]));
      g.position.set(sx > 0 ? XDE : XNDE, 0, 0);
      return g;
    };
    this.add('deShield', shield(1));
    this.add('ndeShield', shield(-1));
    const bolts = new THREE.Group();
    for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      bolts.add(this.cylX(0.006, 0.05, this.steel(), [0.005, Math.sin(a) * R * 0.8, Math.cos(a) * R * 0.8], 6));
      bolts.add(this.cylX(0.011, 0.007, this.steel(), [0.03, Math.sin(a) * R * 0.8, Math.cos(a) * R * 0.8], 6));
    }
    bolts.position.set(XDE, 0, 0);
    this.add('deBolts', bolts);
    const fan = new THREE.Group();
    fan.add(this.cylX(0.025, 0.03, this.mat(COL.dark)));
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; fan.add(this.mesh(new THREE.BoxGeometry(0.028, 0.072, 0.004), this.mat(COL.dark, { roughness: 0.5 }), [0, Math.sin(a) * 0.055, Math.cos(a) * 0.055], [a, 0, 0])); }
    fan.position.set(-0.19, 0, 0);
    this.add('fan', fan);
    const cowl = new THREE.Group();
    cowl.add(this.cylX(R * 1.02, 0.09, this.mat(COL.motor, { roughness: 0.55, side: THREE.DoubleSide }), [0, 0, 0], 40, true));
    const grille = this.mesh(new THREE.CircleGeometry(R * 1.02, 40), this.mat(COL.fin, { side: THREE.DoubleSide }), [-0.045, 0, 0], [0, -Math.PI / 2, 0]);
    cowl.add(grille);
    for (let i = 0; i < 6; i++) cowl.add(this.mesh(new THREE.TorusGeometry(R * (0.25 + i * 0.13), 0.0025, 6, 40), this.mat(COL.dark), [-0.047, 0, 0], [0, Math.PI / 2, 0]));
    cowl.position.set(-0.2, 0, 0);
    this.add('cowl', cowl);

    // rotor and shaft (one part), the bearings on it
    const rotor = new THREE.Group();
    rotor.add(this.cylX(R * 0.8, HALF * 1.7, this.mat(0x7d7362, { roughness: 0.5, metalness: 0.5 })));
    rotor.add(this.cylX(0.0125, 0.56, this.steel(), [0.03, 0, 0]));
    rotor.add(this.mesh(new THREE.BoxGeometry(0.05, 0.004, 0.006), this.mat(COL.brass), [XPUL, 0.0135, 0])); // the key
    this.add('rotor', rotor);
    const de = this.bearing(this.damage);
    de.position.set(XDE, 0, 0);
    this.add('deBearing', de);
    const nde = this.bearing('none');
    nde.position.set(XNDE, 0, 0);
    this.add('ndeBearing', nde);
    const nb = this.bearing('new');
    nb.position.set(0.62, FLOOR + 0.13, 0.25);
    this.add('newBearing', nb, false);
    this.heatMat = new THREE.MeshStandardMaterial({ color: 0xc8372a, emissive: 0xc8372a, emissiveIntensity: 0, transparent: true, opacity: 0 });
    const halo = this.ringX(0.0125, 0.03, 0.017, this.heatMat);
    halo.name = 'halo';
    halo.castShadow = false;
    nb.add(halo);

    // pulleys, belt, guard
    const vpulley = (r: number, w: number) => {
      const pts: THREE.Vector2[] = [];
      for (const [rr, z] of [[0.013, -w / 2], [r, -w / 2], [r, -w / 2 + 0.004], [r * 0.72, 0], [r, w / 2 - 0.004], [r, w / 2], [0.013, w / 2]] as [number, number][]) pts.push(new THREE.Vector2(rr, z));
      return this.mesh(new THREE.LatheGeometry(pts, 48), this.mat(0x6b7178, { roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide }), [0, 0, 0], [0, 0, -Math.PI / 2]);
    };
    const pul = new THREE.Group();
    pul.add(vpulley(RPUL, 0.035));
    pul.position.set(XPUL, 0, 0);
    this.add('pulley', pul);
    const dp = new THREE.Group();
    dp.add(vpulley(RDRIVEN, 0.035));
    dp.add(this.cylX(0.016, 0.3, this.steel(), [-0.12, 0, 0]));
    dp.position.set(...DRIVEN);
    this.add('drivenPulley', dp);
    // the belt: a closed loop on the outer tangents of the two pulleys
    const loop: THREE.Vector3[] = [];
    const rA = RPUL * 0.86, rB = RDRIVEN * 0.86, dy = DRIVEN[1];
    const phi = Math.asin((rB - rA) / dy);
    for (let i = 0; i <= 24; i++) { const a = Math.PI + phi - (i / 24) * (Math.PI + 2 * phi); loop.push(new THREE.Vector3(0, Math.sin(a) * rA, Math.cos(a) * rA)); }
    for (let i = 0; i <= 36; i++) { const a = -phi + (i / 36) * (Math.PI + 2 * phi); loop.push(new THREE.Vector3(0, dy + Math.sin(a) * rB, Math.cos(a) * rB)); }
    const belt = new THREE.Group();
    belt.add(this.mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 140, 0.0065, 6, true), this.mat(COL.dark, { roughness: 0.9 })));
    belt.position.set(XPUL, 0, 0);
    this.add('belt', belt);
    const guard = new THREE.Group();
    const gm = this.mat(0x3a4046, { roughness: 0.5, metalness: 0.4, wireframe: true });
    guard.add(this.mesh(new THREE.BoxGeometry(0.07, 0.86, 0.3, 2, 14, 6), gm, [0, 0.31, 0]));
    guard.position.set(XPUL, 0, 0);
    this.add('guard', guard);

    // the NAADI kit on the drive-end housing, with its status light
    const kit = new THREE.Group();
    kit.add(this.mesh(new THREE.BoxGeometry(0.04, 0.022, 0.032), this.mat(COL.kit, { roughness: 0.4 })));
    this.led = new THREE.MeshStandardMaterial({ color: 0xc8372a, emissive: 0xc8372a, emissiveIntensity: 1.4 });
    kit.add(this.mesh(new THREE.SphereGeometry(0.0035, 12, 8), this.led, [0.012, 0.012, 0.008]));
    kit.position.set(XDE, R + 0.012, 0.02);
    this.add('kit', kit);

    // the isolator on the wall, its handle, the lock and tag
    const iso = new THREE.Group();
    iso.add(this.mesh(new THREE.BoxGeometry(0.12, 0.16, 0.07), this.mat(COL.box), [0, 0, 0]));
    const handle = new THREE.Group();
    handle.add(this.mesh(new THREE.BoxGeometry(0.018, 0.07, 0.018), this.mat(COL.tag, { roughness: 0.5 }), [0, 0.03, 0]));
    handle.position.set(0, 0, 0.045);
    handle.rotation.z = 0;
    iso.add(handle);
    this.handle = handle;
    iso.position.set(-0.5, 0.2, -0.32);
    this.add('isolator', iso);
    const lock = new THREE.Group();
    lock.add(this.mesh(new THREE.TorusGeometry(0.012, 0.0025, 8, 20, Math.PI), this.steel(), [0, 0.01, 0]));
    lock.add(this.mesh(new THREE.BoxGeometry(0.03, 0.026, 0.012), this.mat(COL.brass, { metalness: 0.6, roughness: 0.35 }), [0, -0.006, 0]));
    lock.add(this.mesh(new THREE.BoxGeometry(0.05, 0.075, 0.002), this.mat(COL.tag, { roughness: 0.8 }), [0.008, -0.06, 0.004], [0, 0, 0.08]));
    lock.position.set(-0.5, 0.1, -0.27);
    this.add('lock', lock, false);

    // tools
    const puller = new THREE.Group();
    puller.add(this.cylX(0.005, 0.16, this.steel(), [0.05, 0, 0], 8));
    puller.add(this.cylX(0.03, 0.012, this.mat(0x3a4046, { metalness: 0.5 }), [0.03, 0, 0], 12));
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; puller.add(this.mesh(new THREE.BoxGeometry(0.07, 0.006, 0.008), this.mat(0x3a4046, { metalness: 0.5 }), [-0.005, Math.sin(a) * 0.028, Math.cos(a) * 0.028])); }
    puller.position.set(0.7, 0.2, 0.3);
    this.add('puller', puller, false);
    const heater = new THREE.Group();
    heater.add(this.mesh(new THREE.BoxGeometry(0.2, 0.08, 0.14), this.mat(COL.heater), [0, FLOOR + 0.04, 0]));
    heater.add(this.mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), this.mat(0x3a4046), [-0.05, FLOOR + 0.12, 0]));
    heater.add(this.mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), this.mat(0x3a4046), [0.05, FLOOR + 0.12, 0]));
    heater.add(this.mesh(new THREE.BoxGeometry(0.13, 0.018, 0.018), this.mat(0x3a4046), [0, FLOOR + 0.13, 0]));
    heater.position.set(0.62, 0, 0.25);
    this.add('heater', heater, false);
    const se = new THREE.Group();
    se.add(this.mesh(new THREE.BoxGeometry(0.006, 0.78, 0.03), this.mat(0xb0a27a, { roughness: 0.6 }), [0, 0.3, 0]));
    se.position.set(XPUL + 0.022, 0, 0.0);
    this.add('straightedge', se, false);
    const sp = new THREE.Group();
    sp.add(this.mesh(new THREE.BoxGeometry(0.16, 0.006, 0.022), this.steel(), [0.08, 0, 0]));
    sp.position.set(0.12, FLOOR + 0.045, 0.09);
    sp.rotation.y = -0.5;
    this.add('spanner', sp, false);
  }

  // ---------------------------------------------------------------- poses
  /** Move to a pose; `states` is the pose applied cumulatively from the start (see stateAt). */
  go(state: Map<PartId, PartPose | 'home'>, pose: Pose, opts: { instant?: boolean; fixed?: boolean } = {}) {
    const instant = !!opts.instant;
    const dur = instant || this.reduced ? 0 : this.dur;
    this.tweens = [];
    for (const [id, part] of this.parts) {
      const want = state.get(id);
      const home = part.home;
      const tp = want === 'home' || !want ? null : want;
      const to = tp?.p ? new THREE.Vector3(...tp.p) : want === 'home' || !want ? home.p.clone() : part.obj.position.clone();
      const rt = tp?.r ? new THREE.Euler(...tp.r) : want === 'home' || !want ? home.r : part.obj.rotation;
      const vis = tp?.v ?? (want === 'home' || !want ? home.v : part.obj.visible);
      const rTo = new THREE.Quaternion().setFromEuler(rt);
      const moved = !to.equals(part.obj.position) || !rTo.equals(part.obj.quaternion);
      const oFrom = part.obj.visible ? 1 : 0, oTo = vis ? 1 : 0;
      if (moved || oFrom !== oTo) {
        if (vis) part.obj.visible = true;
        this.tweens.push({ part, from: part.obj.position.clone(), via: tp?.via && moved ? new THREE.Vector3(...tp.via) : null, to, rFrom: part.obj.quaternion.clone(), rTo, oFrom, oTo, hideAtEnd: !vis });
      }
      // seals off at inspection
      const open = tp?.open ?? false;
      part.obj.traverse((o) => { if (o.name === 'seal') o.visible = !open; });
      for (const e of part.edges) e.visible = pose.focus.includes(id);
    }
    const iso = state.get('isolator');
    this.handle.rotation.z = iso && iso !== 'home' && iso.on === false ? -Math.PI / 2 : 0;
    this.spin = pose.spin ?? [];
    this.glowOn = !!pose.glow;
    // the kit's light shows act until the job is done and the machine runs clean
    const c = opts.fixed ? 0xe2e6dd : 0xc8372a;
    this.led.color.setHex(c); this.led.emissive.setHex(c); this.led.emissiveIntensity = opts.fixed ? 0.25 : 1.4;
    this.camFrom = { pos: this.camera.position.clone(), target: this.controls.target.clone() };
    this.camTo = { pos: new THREE.Vector3(...pose.cam.pos), target: new THREE.Vector3(...pose.cam.target) };
    this.camT = 0;
    this.t0 = performance.now();
    this.dur = dur || 1;
    if (!dur) this.finish();
    this.request();
  }

  private finish() {
    for (const t of this.tweens) {
      t.part.obj.position.copy(t.to);
      t.part.obj.quaternion.copy(t.rTo);
      this.opacity(t.part, t.oTo);
      if (t.hideAtEnd) t.part.obj.visible = false;
    }
    this.tweens = [];
    this.camera.position.copy(this.camTo.pos);
    this.controls.target.copy(this.camTo.target);
    this.camT = 1;
  }

  private opacity(p: Part, o: number) { for (const m of p.mats) m.opacity = o; }

  private step(now: number) {
    const k = Math.min(1, (now - this.t0) / this.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    for (const t of this.tweens) {
      if (t.via) {
        if (e < 0.5) t.part.obj.position.lerpVectors(t.from, t.via, e * 2);
        else t.part.obj.position.lerpVectors(t.via, t.to, (e - 0.5) * 2);
      } else t.part.obj.position.lerpVectors(t.from, t.to, e);
      t.part.obj.quaternion.slerpQuaternions(t.rFrom, t.rTo, e);
      this.opacity(t.part, t.oFrom + (t.oTo - t.oFrom) * e);
      if (k >= 1 && t.hideAtEnd) t.part.obj.visible = false;
    }
    if (this.camT < 1) {
      this.camT = k;
      this.camera.position.lerpVectors(this.camFrom.pos, this.camTo.pos, e);
      this.controls.target.lerpVectors(this.camFrom.target, this.camTo.target, e);
    }
    if (k >= 1) this.tweens = [];
    // bolts turn while they travel; the heater glow breathes
    for (const id of this.spin) { const p = this.parts.get(id); if (p && k < 1) p.obj.children.forEach((c) => { if (id === 'feet') c.rotation.y += 0.35; else c.rotation.x += 0.35; }); }
    this.glow += ((this.glowOn ? 1 : 0) - this.glow) * 0.06;
    this.heatMat.opacity = this.glow * (0.35 + 0.15 * Math.sin(now / 240));
    this.heatMat.emissiveIntensity = this.glow * 1.6;
    return k < 1 || Math.abs(this.glow - (this.glowOn ? 1 : 0)) > 0.01 || this.glowOn;
  }

  // ---------------------------------------------------------------- render loop (on demand)
  private request() {
    if (this.raf || this.disposed) return;
    this.raf = requestAnimationFrame((now) => {
      this.raf = 0;
      const busy = this.step(now);
      const damp = this.controls.update();
      this.r.render(this.scene, this.camera);
      if (busy || damp) this.request();
    });
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.r.domElement.style.width = '100%';
    this.r.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.fov = w < 600 ? 44 : 32;
    this.camera.updateProjectionMatrix();
    this.request();
  }

  /** The part under the pointer, if any. */
  pick(clientX: number, clientY: number): HoverInfo | null {
    const rect = this.r.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(v, this.camera);
    const hit = this.ray.intersectObjects(this.pickables.filter((o) => { let x: THREE.Object3D | null = o; while (x) { if (!x.visible) return false; x = x.parent; } return true; }), false)[0];
    if (!hit) return null;
    return { id: hit.object.userData.part as PartId, x: clientX - rect.left, y: clientY - rect.top };
  }

  get bearingLabel() { return this.bearingName; }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose();
    });
    this.r.dispose();
    this.r.domElement.remove();
  }
}

/** The cumulative state of every part after applying the poses of steps 0..i in order. */
export function stateAt(poseIds: string[], i: number) {
  const s = new Map<PartId, PartPose | 'home'>();
  for (let j = 0; j <= i; j++) {
    const p = POSES[poseIds[j]];
    if (!p) continue;
    for (const [id, v] of Object.entries(p.parts) as [PartId, PartPose | 'home'][]) {
      const prev = s.get(id);
      // a pose that only toggles visibility keeps the place it had
      s.set(id, v === 'home' ? 'home' : { ...(prev && prev !== 'home' ? prev : {}), ...v, via: v.via });
    }
  }
  return s;
}
