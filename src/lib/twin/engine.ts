// NAADI digital twin engine: the shed in 3D on the same point paper as the page.
// Imperative three.js wrapped by a React component, so the frame loop, instancing and
// disposal stay under direct control. Machines are matte forms with faint ink edges
// (a technical drawing); each carries a punched-card chain above it and paints its
// status into the floor cells around its footprint. No glow, no bloom.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N_PAST, mulberry32, type State } from '@/lib/model/core';
import { daylightAt, type Daylight } from './daylight';
import { defectFactors, trueRpm } from '@/lib/model/physics';
import { offReason, type Machine } from '@/lib/model/shed';
import type { FutureCard } from '@/lib/model/ahead';
import { activeBearing, activeFault, activeShed, heroId, type Family } from '@/lib/model/setup';
import { motionAt } from './motion';

const PAPER = 0xf3f4ef;

// Day and night (docs/35): the floor is lit by the hour of the card on show, in the four steps of
// a card day and never in between. Mornings come in low from the east, afternoons from high, and
// after dark the shed is lit by its tube lights, overhead, with the paper a shade greyer.
type Light = { hemi: number; sky: number; ground: number; sun: number; sunCol: number; pos: [number, number, number]; paper: number; env: number; floor: number; shadow: number; exposure: number };
const LIGHTS: Record<Daylight, Light> = {
  night: { hemi: 0.34, sky: 0xd5deeb, ground: 0xa9afa7, sun: 1.05, sunCol: 0xe6eeff, pos: [2.6, 18, 0.9], paper: 0xc9cec6, env: 0.2, floor: 0xbcc2bb, shadow: 0.13, exposure: 0.86 },
  morning: { hemi: 1.0, sky: 0xfff6ea, ground: 0xd6d9d0, sun: 2.4, sunCol: 0xffe4bd, pos: [-15, 8.5, 7], paper: 0xf2efe4, env: 0.42, floor: 0xfbf6ea, shadow: 0.26, exposure: 1.02 },
  day: { hemi: 1.2, sky: 0xffffff, ground: 0xd6d9d0, sun: 2.2, sunCol: 0xfffaf0, pos: [7, 15, 9], paper: PAPER, env: 0.42, floor: 0xffffff, shadow: 0.2, exposure: 1.02 },
  evening: { hemi: 0.62, sky: 0xf0ebe4, ground: 0xbfc1b8, sun: 1.35, sunCol: 0xfff0d8, pos: [2.6, 18, 0.9], paper: 0xdcded5, env: 0.3, floor: 0xdfe1d9, shadow: 0.15, exposure: 0.94 },
};

const COL = {
  frame: 0x59626a, body: 0x7b858d, steel: 0xb8bec3, motor: 0x46525c, cloth: 0xece9df, yarn: 0xd8d3c6,
  belt: 0x2a2c2e, chakki: 0x68717a, stone: 0xa39e94, grain: 0xbfae86, sack: 0xeeede6, enamel: 0x55635b,
  pipe: 0x9aa1a6, plinth: 0xd4d5ce, column: 0x8b949b, wood: 0x7b6448,
  card: 0x6e7b86, watch: 0xd99a00, act: 0xc8372a, off: 0xcdd1ca, hole: 0x1b1d20, ink: 0x17191c,
};
const CHAIN = 12; // cards hanging per machine (3 days)
const SLOW = 40; // bearing motion shown 40× slower than life
export type { CameraView } from '@/lib/model/sheds';
/** What the shed shows on top of the card chains: nothing more, vibration ripples, or heat lines. */
export type TwinMode = 'cards' | 'vibration' | 'heat';
/** How often a machine's velocity and temperature channels left normal over its last twelve scored cards. */
export interface ModeReading { vel: number; tmp: number; scored: number }
/** What the renderer is doing, measured on this device: shown under the shed, and used to step quality down. */
export interface TwinStats { fps: number; frameMs: number; quality: 'high' | 'low'; stepped: boolean; calls: number; triangles: number }
import type { CameraView } from '@/lib/model/sheds';
/** A card punched by the Live Lab (one every two seconds), shown on the tenth machine. */
export interface LiveCard { holes: boolean[]; state: 'normal' | 'watch' | 'act' }
/** Where the Live Lab's machine stands: a pedestal fan in the front aisle. */
const LIVE_POS = new THREE.Vector3(-3.3, 0, 3.75);
export const LIVE_ID = 'LAB';

export interface PartLabel { id: string; label: string; detail: string; x: number; y: number; visible: boolean }
export interface EngineOptions {
  machines: Machine[];
  reducedMotion: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  /** the landing's hero: no orbiting or picking, the page scroll drives the camera */
  hero?: boolean;
  /** high: ambient occlusion and 2048 shadows; low: neither, for phones and slow frames */
  quality?: 'high' | 'low';
}

interface MotorRig {
  group: THREE.Group;
  meshes: THREE.Mesh[];
  bell: THREE.Object3D; cowl: THREE.Object3D; box: THREE.Object3D;
  bearing: THREE.Group; balls: THREE.Group; spall: THREE.Mesh | null;
  home: Map<THREE.Object3D, THREE.Vector3>;
  deLocal: THREE.Vector3;
  /** the NAADI kit's status light on the drive-end housing */
  led: THREE.MeshStandardMaterial;
  /** the motor's static frame (body, bands, base, fins), swapped for the Blender model when it loads */
  frame: THREE.Mesh[];
  len: number;
  r: number;
  /** the shaft's stub at the drive end, and (for कंपन) the motor's resting place and its ghost */
  shaft: THREE.Object3D;
  groupHome?: THREE.Vector3;
  ghost?: THREE.Group;
  /** the clip-on kit on the drive-end bell, and (for the placement guide) its markers */
  kit: THREE.Object3D;
  guide?: THREE.Group;
}
interface LoomAnim {
  phase: number; rate: number;
  hA?: THREE.Group; hB?: THREE.Group; sley?: THREE.Group; shuttle?: THREE.Mesh;
  warp?: THREE.LineSegments; warpN?: number; wheel?: THREE.Group;
}
interface Rig { def: Machine; group: THREE.Group; edges: THREE.LineSegments[]; bb: THREE.Box3; center: THREE.Vector3; foot: { x0: number; x1: number; z0: number; z1: number }; anim: LoomAnim; motor: MotorRig | null; statics: THREE.Mesh[] }
interface LiveRig { group: THREE.Group; edges: THREE.LineSegments[]; blades: THREE.Group; bb: THREE.Box3; center: THREE.Vector3; label: THREE.Mesh; chain: THREE.Object3D[]; slot0: number; on: boolean; cards: LiveCard[] }

export class ShedEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  private controls: OrbitControls;
  private rigs = new Map<string, Rig>();
  private live: LiveRig | null = null;
  private pickables: THREE.Object3D[] = [];
  private cards!: THREE.InstancedMesh;
  private holes!: THREE.InstancedMesh;
  private ring!: THREE.InstancedMesh;
  private ringCells: { id: string; x: number; z: number; corner: boolean }[] = [];
  private cardMats: THREE.Matrix4[] = [];
  private holeMats: THREE.Matrix4[] = [];
  private edgeMat = new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.1, depthWrite: false });
  private edgeSel = new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.92, depthWrite: false });
  private xray = new Map<number, THREE.MeshStandardMaterial>();
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private index = N_PAST - 1;
  private selected: string | null = null;
  private inspecting: string | null = null;
  private exploded = 0; // 0..1
  private explodeTarget = 0;
  // कंपन (docs/23 §3): the inspected motor's vibration, slowed and enlarged, and its display clock
  private motion: { family: Family | null; sev: number } | null = null;
  private motionT = 0;
  private fly: { t0: number; dur: number; p0: THREE.Vector3; q0: THREE.Vector3; p1: THREE.Vector3; q1: THREE.Vector3 } | null = null;
  private running = false;
  private lastW = 0;
  private lastH = 0;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private shaftHz = trueRpm() / 60;
  private simT = 0;
  private lastFrame = 0;
  private lastPass: number[] = [];
  private flash = 0;
  private downAt: [number, number] | null = null;
  private hoverId: string | null = null;
  private disposed = false;
  /** Called when the browser takes the GL context away, and when it gives it back. */
  onContextLost?: () => void;
  onContextRestored?: () => void;
  private composer: EffectComposer | null = null;
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private tubeMat = new THREE.MeshStandardMaterial({ color: 0xf6f8f4, emissive: 0xf4f7f2, emissiveIntensity: 1.1, roughness: 0.3 });
  private fans: THREE.Group[] = [];
  private stopped = new Set<string>();
  private powerCut = false;
  private grain: THREE.CanvasTexture | null = null;
  private frameMs = 16.7;
  private slowSince = 0;
  private stepped = false;
  private bornAt = performance.now();
  private mode: TwinMode = 'cards';
  private overlays = new Map<string, { rings: THREE.Mesh[]; heat: THREE.Mesh[]; heatBase: THREE.Vector3; reading: ModeReading }>();

  constructor(private host: HTMLElement, private opts: EngineOptions) {
    const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.02;
    // count draw calls across every pass of a frame, not just the last one
    r.info.autoReset = false;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor(PAPER, 1);
    r.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(r.domElement);
    // a phone drops the GL context under memory pressure: stop drawing and tell the page,
    // which offers a reload; three.js re-uploads everything if the browser gives it back
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stop(); this.onContextLost?.(); });
    r.domElement.addEventListener('webglcontextrestored', () => { this.start(); this.onContextRestored?.(); });
    this.renderer = r;

    this.scene.fog = new THREE.Fog(PAPER, 30, 72);
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.12, maxPolarAngle: Math.PI * 0.47, minDistance: 1.2, maxDistance: 42, screenSpacePanning: true });
    // the hero is driven by the page scroll: orbiting would swallow the wheel
    if (opts.hero) this.controls.enabled = false;
    // the arrow keys pan the view when its frame has keyboard focus (the page gives it tabindex)
    else this.controls.listenToKeyEvents(host);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xd6d9d0, 1.2);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(0xfffaf0, 2.2);
    this.sun = sun;
    sun.position.set(7, 15, 9);
    sun.target.position.set(1.5, 0, -0.5);
    sun.castShadow = true;
    const high = (opts.quality ?? 'high') === 'high';
    sun.shadow.mapSize.set(high ? 2048 : 1024, high ? 2048 : 1024);
    sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 11, bottom: -11, near: 1, far: 45 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);

    this.buildFloor();
    this.buildStructure();
    this.buildMachines();
    this.buildServices();
    this.buildStock();
    this.buildOverlays();
    this.buildLive();
    this.buildFigure();
    this.buildFloorPaint();
    this.buildChains();
    this.view('shed', true);
    this.paint();
    void this.loadModels();

    // contact shading where machines meet the floor and parts meet each other: ambient occlusion, no glow
    if (high) {
      const comp = new EffectComposer(r);
      comp.addPass(new RenderPass(this.scene, this.camera));
      const ao = new GTAOPass(this.scene, this.camera, 640, 360);
      ao.blendIntensity = 0.85;
      ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1 });
      comp.addPass(ao);
      comp.addPass(new OutputPass());
      this.composer = comp;
    }

    const el = r.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerleave', this.onLeave);
    el.addEventListener('dblclick', this.onDouble);

    this.ro = new ResizeObserver(() => {
      this.resize();
      if (!this.running) this.frame(performance.now());
    });
    this.ro.observe(host);
    this.resize();
    this.io = new IntersectionObserver(([e]) => (e.isIntersecting ? this.start() : this.stop()));
    this.io.observe(host);
  }

  // ------------------------------------------------------------ public API
  start() { if (!this.running && !this.disposed) { this.running = true; this.lastFrame = performance.now(); this.renderer.setAnimationLoop(this.frame); } }
  stop() { this.running = false; this.renderer.setAnimationLoop(null); }
  setIndex(k: number) { this.index = k; this.paint(); }
  // ---- looking ahead (docs/33 §11): forecast cards past the last punched one, per machine; a card
  // whose machine has failed on that path stands the machine still
  private future = new Map<string, FutureCard[]>();
  setFuture(f: Map<string, FutureCard[]> | null) { this.future = f ?? new Map(); this.paint(); }
  private cardAt(def: Machine, k: number): FutureCard {
    const n = def.cards.length;
    if (k < n) return def.cards[k];
    const f = this.future.get(def.id);
    return f?.[k - n] ?? def.cards[n - 1];
  }
  /** Show or hide the Live Lab's machine: a fan whose chain is punched by the visitor's sensor. */
  setLive(on: boolean) {
    const L = this.live;
    if (!L || L.on === on) return;
    L.on = on;
    L.group.visible = L.label.visible = on;
    for (const o of L.chain) o.visible = on;
    if (!on && this.selected === LIVE_ID) this.selected = null;
    this.paint();
  }
  setLiveCards(cards: LiveCard[]) { if (this.live) { this.live.cards = cards; this.paint(); } }
  setShaftHz(hz: number) { this.shaftHz = hz; }
  select(id: string | null, focus = true) {
    this.selected = id;
    this.paint();
    if (focus && id && !this.inspecting) this.focusMachine(id);
  }
  view(name: CameraView, instant = false) {
    // each kind of shed frames its own rows (sheds.ts)
    if (this.inspecting) this.inspect(null);
    const [p, t] = activeShed().views[name].at;
    this.flyTo(new THREE.Vector3(...p), new THREE.Vector3(...t), instant);
  }
  /** X-ray a machine's motor and reveal its drive-end bearing; null returns to the shed. */
  inspect(id: string | null) {
    const prev = this.inspecting ? this.rigs.get(this.inspecting) : null;
    if (prev?.motor) { this.setXray(prev.motor, false); if (prev.motor.ghost) prev.motor.ghost.visible = false; this.restMotor(prev.motor); }
    if (prev?.motor?.guide) { prev.motor.group.remove(prev.motor.guide); prev.motor.guide = undefined; prev.motor.kit.visible = true; prev.motor.kit.position.copy(prev.motor.home.get(prev.motor.kit)!); }
    this.motion = null;
    this.explodeTarget = 0;
    this.inspecting = null;
    if (!id) { this.paint(); return false; }
    const rig = this.rigs.get(id);
    if (!rig?.motor) return false;
    this.inspecting = id;
    this.selected = id;
    this.setXray(rig.motor, true);
    // look in from the open (non-drive) side and the aisle, through the x-rayed housing
    const de = rig.motor.group.localToWorld(rig.motor.deLocal.clone());
    this.flyTo(de.clone().add(new THREE.Vector3(0.62, 0.34, 0.78)), de.clone().add(new THREE.Vector3(0.1, 0, 0)));
    this.paint();
    return true;
  }
  explode(on: boolean) { if (this.inspecting) this.explodeTarget = on ? 1 : 0; }
  /** कंपन: play the inspected motor's vibration for a fault family at a severity (0–1); null stops it. */
  setMotion(m: { family: Family | null; sev: number } | null) {
    this.motion = m;
    const rig = this.inspecting ? this.rigs.get(this.inspecting) : null;
    if (rig?.motor) {
      const mo = rig.motor;
      if (m && !mo.ghost) mo.ghost = this.ghostOf(mo);
      if (mo.ghost) mo.ghost.visible = !!m;
      if (!m) this.restMotor(mo);
    }
  }
  // ---- where the kit goes (docs/23 §4): markers on the inspected motor, and the kit snapping on
  private guideAt = 0;
  /** Show where the clip-on kit (or, phone only, the phone) goes on the inspected motor; null hides it. */
  showKitGuide(variant: 'kit' | 'phone' | null) {
    const rig = this.inspecting ? this.rigs.get(this.inspecting) : null;
    const mo = rig?.motor;
    if (!mo) return false;
    if (mo.guide) { mo.group.remove(mo.guide); mo.guide.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); mo.guide = undefined; }
    mo.kit.visible = true;
    mo.kit.position.copy(mo.home.get(mo.kit)!);
    if (!variant) return true;
    const g = new THREE.Group();
    const ink = new THREE.MeshBasicMaterial({ color: COL.ink });
    const act = new THREE.MeshBasicMaterial({ color: COL.act });
    const bellX = -mo.len / 2 - 0.02, axisY = mo.r + 0.05, top = axisY + mo.r * 0.86;
    if (variant === 'phone') {
      // phone only: the phone itself lies on the bell, held with a band, its microphone to the bearing
      mo.kit.visible = false;
      const phone = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.009, 0.15), new THREE.MeshStandardMaterial({ color: 0x2a3034, roughness: 0.3 }));
      phone.position.set(bellX, top + 0.006, 0);
      g.add(phone);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(variant === 'kit' ? 0.07 : 0.1, 0.0035, 8, 64), ink);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(bellX, top + 0.045, 0);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.045, 20), ink);
    cone.rotation.x = Math.PI;
    cone.position.set(bellX, top + 0.13, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.08, 10), ink);
    stem.position.set(bellX, top + 0.19, 0);
    g.add(ring, cone, stem);
    // not here: a cross on the fan cowl's end, where a sensor hears the fan, not the bearing
    const endX = mo.len / 2 + 0.1 + 0.006;
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.15, 0.02), act);
      bar.position.set(endX, axisY, 0);
      bar.rotation.x = a;
      g.add(bar);
    }
    g.userData.kitAt = new THREE.Vector3(bellX, top + 0.05, 0);
    g.userData.cowlAt = new THREE.Vector3(endX, axisY + 0.08, 0);
    mo.group.add(g);
    mo.guide = g;
    this.guideAt = performance.now();
    return true;
  }
  /** The guide's two places on the screen, for the page to label in the owner's language. */
  guidePoints() {
    const mo = this.inspecting ? this.rigs.get(this.inspecting)?.motor : null;
    if (!mo?.guide) return null;
    const p = (v: THREE.Vector3) => this.toScreen(mo.group.localToWorld(v.clone()).toArray() as [number, number, number]);
    return { kit: p(mo.guide.userData.kitAt), cowl: p(mo.guide.userData.cowlAt) };
  }
  /** A faint ink outline of the motor at rest, left in place while the motor moves. */
  private ghostOf(mo: MotorRig) {
    const ghost = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.28, depthTest: false });
    mo.group.updateMatrixWorld(true);
    const inv = mo.group.matrixWorld.clone().invert();
    const take = (o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.geometry || m.userData.noEdges) return;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), mat);
      e.matrixAutoUpdate = false;
      e.matrix.copy(inv).multiply(m.matrixWorld);
      e.renderOrder = 3;
      ghost.add(e);
    };
    for (const m of [...mo.frame, mo.bell, mo.cowl, mo.box]) take(m);
    take(mo.shaft);
    ghost.position.copy(mo.group.position);
    ghost.quaternion.copy(mo.group.quaternion);
    ghost.scale.copy(mo.group.scale);
    ghost.visible = false;
    mo.group.parent?.add(ghost);
    return ghost;
  }
  private restMotor(mo: MotorRig) {
    if (mo.groupHome) mo.group.position.copy(mo.groupHome);
    mo.shaft.position.copy(mo.home.get(mo.shaft)!);
  }
  get isInspecting() { return this.inspecting; }
  canInspect(id: string) { return !!this.rigs.get(id)?.motor; }
  /** Screen positions of the motor's parts while inspecting, for HTML leader labels. */
  partLabels(): PartLabel[] {
    if (!this.inspecting) return [];
    const m = this.rigs.get(this.inspecting)?.motor;
    if (!m) return [];
    const rect = this.renderer.domElement.getBoundingClientRect();
    const project = (o: THREE.Object3D, off = new THREE.Vector3()) => {
      const v = o.getWorldPosition(new THREE.Vector3()).add(off).project(this.camera);
      return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, visible: v.z < 1 };
    };
    const F = defectFactors(), B = activeBearing();
    const items: PartLabel[] = [
      { id: 'bearing', label: `${B.name} bearing`, detail: `${B.n} balls · BPFO ${(F.BPFO * this.shaftHz).toFixed(1)} Hz · ₹${B.price}`, ...project(m.bearing, new THREE.Vector3(0, 0.07, 0)) },
      { id: 'bell', label: 'Drive-end bell', detail: 'Bearing housing, cast iron', ...project(m.bell, new THREE.Vector3(0, -0.1, 0)) },
      { id: 'stator', label: 'Stator and rotor', detail: activeShed().motor, ...project(m.group, new THREE.Vector3(0, 0.36, 0)) },
      { id: 'cowl', label: 'Fan cowl', detail: `Non-drive end, ${B.nde} bearing`, ...project(m.cowl, new THREE.Vector3(0, 0.1, 0)) },
    ];
    return this.exploded > 0.5 ? items : items.slice(0, 1);
  }
  screenOf(id: string) {
    const rig = id === LIVE_ID ? this.live : this.rigs.get(id);
    if (!rig) return null;
    const v = new THREE.Vector3(rig.center.x, rig.bb.max.y + 0.25, rig.center.z).project(this.camera);
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
  }
  /** Frame rate and work per frame on this device, averaged over the last second or so. */
  stats(): TwinStats {
    const info = this.renderer.info.render;
    return { fps: 1000 / this.frameMs, frameMs: this.frameMs, quality: this.composer ? 'high' : 'low', stepped: this.stepped, calls: info.calls, triangles: info.triangles };
  }
  /** Step down once when frames stay slow: no ambient occlusion, half the shadow resolution. */
  private stepDown() {
    if (!this.composer) return;
    this.composer.dispose();
    this.composer = null;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.stepped = true;
  }
  /** Show vibration ripples or heat lines over the shed, or neither. */
  setMode(m: TwinMode) {
    this.mode = m;
    for (const [id, o] of this.overlays) {
      for (const r of o.rings) r.visible = m === 'vibration';
      for (const l of o.heat) l.visible = m === 'heat';
      const rig = this.rigs.get(id);
      if (rig) rig.group.position.set(...rig.def.pos);
    }
  }
  /** What the vibration and heat views are drawn from, for a machine's tag. */
  readingOf(id: string): ModeReading | null { return this.overlays.get(id)?.reading ?? null; }
  /** Put the camera exactly here (the landing's scroll path); no flight. */
  setCamera(pos: [number, number, number], target: [number, number, number]) {
    this.fly = null;
    this.camera.position.set(...pos);
    this.controls.target.set(...target);
  }
  /** World points worth flying to on a machine: its centre and its motor's drive-end bearing. */
  focusOf(id: string) {
    const rig = this.rigs.get(id);
    if (!rig) return null;
    const de = rig.motor ? rig.motor.group.localToWorld(rig.motor.deLocal.clone()) : rig.center.clone();
    return { center: rig.center.toArray() as [number, number, number], de: de.toArray() as [number, number, number] };
  }
  // ---- for the stethoscope (docs/23 §1): read-only views of the camera and the floor
  /** The machine under a point on the screen, as a click would pick it. */
  pickAt(clientX: number, clientY: number): string | null { return this.pick({ clientX, clientY } as MouseEvent); }
  /** Where the camera stands and which way it looks: the listener's pose. */
  cameraPose() {
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    return { pos: this.camera.position.toArray() as [number, number, number], fwd: fwd.toArray() as [number, number, number], up: this.camera.up.toArray() as [number, number, number] };
  }
  /** A machine's centre on the floor. */
  positionOf(id: string) { const rig = this.rigs.get(id); return rig ? (rig.center.toArray() as [number, number, number]) : null; }
  /** A world point on the canvas, in CSS pixels from its top left; null behind the camera. */
  toScreen(p: [number, number, number]) {
    const v = new THREE.Vector3(...p).project(this.camera);
    if (v.z > 1) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    return { x: ((v.x + 1) / 2) * r.width, y: ((1 - v.y) / 2) * r.height };
  }
  /** Debug aid for background tabs: draw one frame without the loop. */
  renderOnce(time = 1200) { this.resize(); this.fly = null; this.frame(time); }

  dispose() {
    this.disposed = true;
    this.stop();
    this.ro.disconnect();
    this.io.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerleave', this.onLeave);
    el.removeEventListener('dblclick', this.onDouble);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else if (mat) {
        const map = (mat as THREE.MeshBasicMaterial).map;
        if (map) map.dispose();
        mat.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    el.remove();
  }

  // ------------------------------------------------------------ materials and helpers
  private mat(c: number, o: THREE.MeshStandardMaterialParameters = {}) {
    const key = c + JSON.stringify(o);
    let m = this.mats.get(key);
    if (!m) {
      // painted and cast surfaces carry a fine grain in their roughness and relief, so they read as
      // material under the light rather than flat colour; polished steel stays smooth
      const g = (o.metalness ?? 0) < 0.5 ? this.grainTex() : null;
      m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.06, ...(g ? { roughnessMap: g, bumpMap: g, bumpScale: 0.35 } : {}), ...o });
      this.mats.set(key, m);
    }
    return m;
  }
  /** A shared 256-px grain: value noise with a few paint chips, tiled. */
  private grainTex() {
    if (this.grain) return this.grain;
    const n = 256, c = document.createElement('canvas');
    c.width = c.height = n;
    const g = c.getContext('2d')!;
    const img = g.createImageData(n, n);
    let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n * n; i++) {
      const v = 190 + Math.round(rnd() * 50);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.globalAlpha = 0.5;
    for (let k = 0; k < 60; k++) { g.fillStyle = rnd() > 0.5 ? '#9a9a9a' : '#f2f2f2'; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 1 + rnd() * 4, 1 + rnd() * 2.5, rnd() * 3, 0, Math.PI * 2); g.fill(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    this.grain = t;
    return t;
  }
  private steel() { return this.mat(COL.steel, { roughness: 0.4, metalness: 0.6 }); }
  private mesh(geo: THREE.BufferGeometry, m: number | THREE.Material) {
    const x = new THREE.Mesh(geo, typeof m === 'number' ? this.mat(m) : m);
    x.castShadow = true;
    x.receiveShadow = true;
    return x;
  }
  private box(w: number, h: number, d: number, c: number | THREE.Material) { return this.mesh(new THREE.BoxGeometry(w, h, d), c); }
  private cylX(r: number, len: number, c: number | THREE.Material, seg = 28) {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.rotateZ(Math.PI / 2);
    return this.mesh(g, c);
  }
  private addEdges(obj: THREE.Object3D, material: THREE.LineBasicMaterial, list?: THREE.LineSegments[]) {
    // the light tier skips the ink outlines: one draw call per part, the largest cost on a phone
    if ((this.opts.quality ?? 'high') === 'low') return;
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.noEdges) return;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), material);
      e.raycast = () => {};
      m.add(e);
      list?.push(e);
    });
  }

  /** The machines modelled in Blender (scripts/blender/naadi_machines.py): bevelled bodies with
   *  ambient occlusion baked by Cycles. Each replaces its machine's procedural static meshes and keeps
   *  the engine's own materials, taking only the baked occlusion map. The moving and inspectable parts
   *  stay procedural. If a file fails to load, the procedural shed simply stays. */
  private async loadModels() {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      // the files are Meshopt-compressed (scripts/compress-models.mjs): a third of the bytes on the wire
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      const get = (n: string) => loader.loadAsync(`/models/${n}.glb`).then((g) => g.scene).catch(() => null);
      const kinds = [...new Set([...this.rigs.values()].map((r) => r.def.kind))];
      // the people are scenery: they come when the browser is idle, after the machines
      const later = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
      later(() => { if (!this.disposed) void this.loadPeople(loader); }, { timeout: 6000 });
      const [motor, ...bodies] = await Promise.all([get('motor'), ...kinds.map((k) => get(k))]);
      if (this.disposed) return;
      const scenes = new Map(kinds.map((k, i) => [k, bodies[i]]));
      const adopt = (src: THREE.Object3D, id: string) => {
        const meshes: THREE.Mesh[] = [];
        src.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const lm = m.material as THREE.MeshStandardMaterial;
          const hex = (COL as Record<string, number>)[lm.name] ?? COL.body;
          const mat = this.mat(hex, lm.name === 'steel' ? { roughness: 0.4, metalness: 0.6 } : {}).clone();
          if (lm.aoMap) { mat.aoMap = lm.aoMap; mat.aoMapIntensity = 1; }
          m.material = mat;
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.mid = id;
          meshes.push(m);
        });
        return meshes;
      };
      for (const [id, rig] of this.rigs) {
        const body = scenes.get(rig.def.kind);
        if (body && rig.statics.length) {
          const inst = body.clone(true);
          const meshes = adopt(inst, id);
          for (const m of rig.statics) { rig.group.remove(m); const i = this.pickables.indexOf(m); if (i >= 0) this.pickables.splice(i, 1); }
          rig.group.add(inst);
          this.pickables.push(...meshes);
          rig.statics = meshes;
        }
        const mo = rig.motor;
        if (motor && mo) {
          const inst = motor.clone(true);
          inst.scale.set(mo.len / 0.34, mo.r / 0.15, mo.r / 0.15);
          const meshes = adopt(inst, id);
          for (const m of mo.frame) { mo.group.remove(m); const i = this.pickables.indexOf(m); if (i >= 0) this.pickables.splice(i, 1); }
          mo.group.add(inst);
          this.pickables.push(...meshes);
          // x-ray swaps these materials too, so inspection keeps working
          mo.meshes.splice(0, mo.meshes.length, ...meshes, mo.bell as THREE.Mesh, mo.cowl as THREE.Mesh, mo.box as THREE.Mesh);
          mo.frame = meshes;
        }
      }
      if (this.inspecting) { const m = this.rigs.get(this.inspecting)?.motor; if (m) this.setXray(m, true); }
      this.modelsLoaded = true;
    } catch (err) {
      console.warn('Blender models unavailable, keeping the procedural shed:', err);
    }
  }
  modelsLoaded = false;

  /** Merge a group's static mesh children into one mesh per material, keeping the parts that move,
   *  explode or x-ray separate. A machine drops from dozens of draw calls (twice that with shadows)
   *  to a handful. Returns the merged meshes. */
  private mergeStatic(group: THREE.Group, keep: Set<THREE.Object3D>) {
    const byMat = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of [...group.children]) {
      const m = c as THREE.Mesh;
      if (!m.isMesh || keep.has(m) || m.children.length || Array.isArray(m.material)) continue;
      const list = byMat.get(m.material as THREE.Material) ?? [];
      list.push(m);
      byMat.set(m.material as THREE.Material, list);
    }
    const out: THREE.Mesh[] = [];
    for (const [mat, list] of byMat) {
      if (list.length < 2) { out.push(...list); continue; }
      const geos = list.map((m) => {
        m.updateMatrix();
        const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
        return g;
      });
      const merged = mergeGeometries(geos);
      geos.forEach((g) => g.dispose());
      if (!merged) { out.push(...list); continue; }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = list.some((m) => m.castShadow);
      mesh.receiveShadow = true;
      mesh.userData.noEdges = list.every((m) => m.userData.noEdges);
      for (const m of list) { group.remove(m); m.geometry.dispose(); }
      group.add(mesh);
      out.push(mesh);
    }
    return out;
  }

  // ------------------------------------------------------------ the world
  private buildFloor() {
    const c = document.createElement('canvas');
    c.width = c.height = 1024; // 8 m × 8 m: 32 cells of 0.25 m, bold every 2 m
    const g = c.getContext('2d')!;
    g.fillStyle = '#F3F4EF';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i <= 32; i++) {
      const p = i * 32, bold = i % 8 === 0, w = bold ? 3 : 1.5;
      g.fillStyle = bold ? 'rgba(64,108,98,.34)' : 'rgba(64,108,98,.16)';
      g.fillRect(p - w / 2, 0, w, 1024);
      g.fillRect(0, p - w / 2, 1024, w);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(12, 12);
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.floorMat = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(96, 96), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.catcherMat = new THREE.ShadowMaterial({ color: 0x1d2b27, opacity: 0.2 });
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), this.catcherMat);
    catcher.rotation.x = -Math.PI / 2;
    catcher.position.set(1.5, 0.002, -0.5);
    catcher.receiveShadow = true;
    this.scene.add(catcher);
  }

  /** One static mesh from many boxes: [w, h, d, x, y, z, rotX?]. Keeps the building to a few draw calls. */
  private boxes(parts: number[][], m: THREE.Material, shadow = true) {
    const geos = parts.map(([w, h, d, x, y, z, rx = 0]) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      g.translate(x, y, z);
      return g;
    });
    const mesh = new THREE.Mesh(mergeGeometries(geos), m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    geos.forEach((g) => g.dispose());
    return mesh;
  }

  /** The shed: a limewashed back wall with barred windows, steel portal frames with trusses and
   *  purlins, a roof sheet with skylights over the back half (the front is left open so the camera
   *  sees in), tube lights on chains and slow ceiling fans. Neutral materials only: colour is status. */
  private buildStructure() {
    const X0 = -9.2, X1 = 12.8, ZB = -5.1, ZF = 4.7, EAVE = 4.7, RIDGE = 6.1, ZR = -0.2;
    const cols = [-8.4, -1.6, 5.2, 12];
    // the back wall: limewash over brick courses, plinth band, windows with bars
    const wc = document.createElement('canvas');
    wc.width = 1024; wc.height = 256;
    const g = wc.getContext('2d')!;
    g.fillStyle = '#e3e6df'; g.fillRect(0, 0, 1024, 256);
    let seed = 5;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    g.strokeStyle = 'rgba(70,80,74,.10)'; g.lineWidth = 1;
    for (let y = 0; y < 256; y += 8) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke();
      for (let x = (y / 8) % 2 ? 0 : 12; x < 1024; x += 24) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); }
    }
    for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(120,122,110,${0.04 + rnd() * 0.07})`; g.fillRect(rnd() * 1024, rnd() * 256, 10 + rnd() * 60, 4 + rnd() * 26); }
    g.fillStyle = 'rgba(96,104,96,.22)'; g.fillRect(0, 226, 1024, 30);
    const wt = new THREE.CanvasTexture(wc);
    wt.colorSpace = THREE.SRGBColorSpace;
    wt.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const wallMat = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95, metalness: 0, bumpMap: this.grainTex(), bumpScale: 0.6 });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, EAVE, 0.24), wallMat);
    wall.position.set((X0 + X1) / 2, EAVE / 2, ZB - 0.25);
    wall.receiveShadow = true;
    wall.raycast = () => {};
    this.scene.add(wall);
    const glass = new THREE.MeshStandardMaterial({ color: 0x9fb0ad, roughness: 0.15, metalness: 0.2, envMapIntensity: 1.4 });
    const steelDark = this.mat(0x4a535a, { roughness: 0.55, metalness: 0.5 });
    const windows: number[][] = [], bars: number[][] = [];
    for (const wx of [-5, 1.8, 8.6]) {
      windows.push([2.4, 1.3, 0.04, wx, 3.1, ZB - 0.12]);
      for (let b = -1.05; b <= 1.06; b += 0.15) bars.push([0.025, 1.3, 0.03, wx + b, 3.1, ZB - 0.09]);
      bars.push([2.5, 0.06, 0.06, wx, 2.42, ZB - 0.1], [2.5, 0.06, 0.06, wx, 3.78, ZB - 0.1]);
    }
    this.scene.add(this.boxes(windows, glass, false), this.boxes(bars, steelDark, false));

    // portal frames: front and back columns with a truss between them, purlins across
    const steel = this.mat(COL.column, { roughness: 0.6, metalness: 0.35 });
    const frame: number[][] = [];
    const chord = (z0: number, y0: number, z1: number, y1: number, x: number, t = 0.09) => {
      const len = Math.hypot(z1 - z0, y1 - y0);
      frame.push([t, t, len, x, (y0 + y1) / 2, (z0 + z1) / 2, -Math.atan2(y1 - y0, z1 - z0)]);
    };
    // a cutaway, as a section drawing would show it: the back half of the frame and roof stand, the
    // half towards the camera is left off so the machines read clearly from above
    for (const x of cols) {
      frame.push([0.24, EAVE, 0.24, x, EAVE / 2, ZB]);
      chord(ZB, EAVE, ZR + 0.6, EAVE, x);
      chord(ZB, EAVE, ZR, RIDGE, x);
      chord(ZR, RIDGE, ZR + 0.6, RIDGE - ((RIDGE - EAVE) * 0.6) / (ZF - ZR), x);
      for (let i = 1; i < 4; i++) {
        const z = ZB + ((ZF - ZB) * i) / 8;
        const top = z < ZR ? EAVE + ((RIDGE - EAVE) * (z - ZB)) / (ZR - ZB) : RIDGE - ((RIDGE - EAVE) * (z - ZR)) / (ZF - ZR);
        chord(z, EAVE, z, top, x, 0.05);
        const z2 = ZB + ((ZF - ZB) * (i + (i < 4 ? 1 : -1))) / 8;
        const top2 = z2 < ZR ? EAVE + ((RIDGE - EAVE) * (z2 - ZB)) / (ZR - ZB) : RIDGE - ((RIDGE - EAVE) * (z2 - ZR)) / (ZF - ZR);
        chord(z, EAVE, z2, top2, x, 0.04);
      }
    }
    for (let i = 0; i <= 6; i++) {
      const zb = ZB + ((ZR - ZB) * i) / 6, yb = EAVE + ((RIDGE - EAVE) * i) / 6;
      frame.push([cols[3] - cols[0] + 0.6, 0.07, 0.1, (cols[0] + cols[3]) / 2, yb + 0.08, zb]);
    }
    this.scene.add(this.boxes(frame, steel));

    // the roof sheet over the back slope, with three skylight panels
    const rc = document.createElement('canvas');
    rc.width = 64; rc.height = 8;
    const rg = rc.getContext('2d')!;
    for (let x = 0; x < 64; x++) { const v = 150 + Math.round(70 * (0.5 + 0.5 * Math.cos((x / 64) * Math.PI * 8))); rg.fillStyle = `rgb(${v},${v},${v})`; rg.fillRect(x, 0, 1, 8); }
    const corr = new THREE.CanvasTexture(rc);
    corr.wrapS = corr.wrapT = THREE.RepeatWrapping;
    corr.repeat.set(28, 1);
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c2, roughness: 0.5, metalness: 0.55, bumpMap: corr, bumpScale: 2.2, side: THREE.DoubleSide });
    const slope = Math.hypot(ZR - ZB, RIDGE - EAVE), ang = Math.atan2(RIDGE - EAVE, ZR - ZB);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(cols[3] - cols[0] + 0.8, slope), sheetMat);
    sheet.rotation.x = -Math.PI / 2 - ang;
    sheet.position.set((cols[0] + cols[3]) / 2, (EAVE + RIDGE) / 2 + 0.16, (ZB + ZR) / 2);
    sheet.receiveShadow = true;
    sheet.raycast = () => {};
    this.scene.add(sheet);
    const sky = new THREE.MeshStandardMaterial({ color: 0xf4f6f1, roughness: 0.4, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    for (const x of [-5, 1.8, 8.6]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.6, slope * 0.6), sky);
      p.rotation.copy(sheet.rotation);
      p.position.set(x, (EAVE + RIDGE) / 2 + 0.18, (ZB + ZR) / 2);
      p.raycast = () => {};
      this.scene.add(p);
    }

    // tube lights on chains over each row, and three ceiling fans
    const tubes: number[][] = [], housings: number[][] = [], chains: number[][] = [];
    for (const z of [-2.6, -0.6]) for (const x of [-5, 1.8, 8.6]) {
      const roofY = EAVE + ((RIDGE - EAVE) * (z - ZB)) / (ZR - ZB);
      housings.push([1.3, 0.05, 0.11, x, 4.06, z]);
      tubes.push([1.22, 0.035, 0.035, x, 4.02, z]);
      chains.push([0.008, roofY - 4.06, 0.008, x - 0.5, (roofY + 4.06) / 2, z], [0.008, roofY - 4.06, 0.008, x + 0.5, (roofY + 4.06) / 2, z]);
    }
    this.scene.add(this.boxes(housings, this.mat(0xdfe2dc, { roughness: 0.5 }), false), this.boxes(tubes, this.tubeMat, false), this.boxes(chains, steelDark, false));
    for (const x of [-3.2, 3.5]) {
      const fan = new THREE.Group();
      const rod = this.mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), steelDark);
      rod.position.y = 0.25;
      const hub = this.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 20), this.mat(0xe4e6e0, { roughness: 0.45 }));
      const blades = new THREE.Group();
      for (let b = 0; b < 3; b++) {
        const bl = this.box(0.62, 0.008, 0.11, this.mat(0xe4e6e0, { roughness: 0.45 }));
        bl.position.x = 0.38;
        const arm = new THREE.Group();
        arm.rotation.y = (b * Math.PI * 2) / 3;
        arm.add(bl);
        blades.add(arm);
      }
      fan.add(rod, hub, blades);
      fan.position.set(x, 4.1, -1.6);
      rod.scale.y = 1 + (EAVE + ((RIDGE - EAVE) * (-1.6 - ZB)) / (ZR - ZB) - 4.6) / 0.5;
      rod.position.y = 0.25 * rod.scale.y;
      fan.userData.blades = blades;
      this.scene.add(fan);
      this.fans.push(fan);
    }
  }

  /** What a powered shed has on its walls and overhead: the distribution board with its meter, a
   *  cable tray along the wall with a drop to every motor, and the NAADI gateway by the board. */
  private buildServices() {
    const ZW = -5.18, Y = 4.42;
    const board = new THREE.Group();
    const cab = this.box(0.62, 0.86, 0.16, this.mat(0x9aa3a6, { roughness: 0.55, metalness: 0.3 }));
    const meter = this.box(0.2, 0.26, 0.03, this.mat(0xe9ece4, { roughness: 0.4 }));
    meter.position.set(-0.12, 0.18, 0.095);
    const dial = this.box(0.12, 0.06, 0.01, this.mat(0x2a3034, { roughness: 0.2 }));
    dial.position.set(-0.12, 0.22, 0.115);
    const mcb = this.box(0.42, 0.08, 0.04, this.mat(0x30363b, { roughness: 0.5 }));
    mcb.position.set(0.02, -0.18, 0.1);
    board.add(cab, meter, dial, mcb);
    board.position.set(11.2, 1.7, ZW + 0.1);
    this.scene.add(board);
    // the gateway: a small white box with an antenna, the one thing NAADI adds to the wall
    const gw = new THREE.Group();
    const gbox = this.box(0.22, 0.14, 0.06, this.mat(0xf2f3ef, { roughness: 0.4 }));
    const ant = this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), this.mat(0x2a3034, { roughness: 0.4 }));
    ant.position.set(0.08, 0.17, 0);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshStandardMaterial({ color: COL.ink, emissive: 0x1f8a55, emissiveIntensity: 0.8 }));
    led.position.set(-0.07, 0.02, 0.032);
    gw.add(gbox, ant, led);
    gw.position.set(10.3, 2.3, ZW + 0.04);
    this.scene.add(gw);
    // cable tray along the wall, up from the board, and a drop from overhead to each motor's terminal box
    const tray: number[][] = [[0.06, Y - 2.15, 0.06, 11.2, (Y + 2.15) / 2, ZW + 0.05], [22.2, 0.05, 0.16, 1.8, Y, ZW + 0.1]];
    const drops: number[][] = [];
    for (const rig of this.rigs.values()) {
      if (!rig.motor) continue;
      const top = rig.motor.box.getWorldPosition(new THREE.Vector3());
      tray.push([0.14, 0.05, Math.abs(top.z - ZW), top.x, Y, (top.z + ZW) / 2]);
      drops.push([0.024, Y - top.y - 0.04, 0.024, top.x, (Y + top.y) / 2, top.z]);
    }
    this.scene.add(this.boxes(tray, this.mat(0x8e979b, { roughness: 0.6, metalness: 0.4 }), false), this.boxes(drops, this.mat(0x2a3034, { roughness: 0.7 }), false));
  }

  /** The vibration and heat views, drawn in ink like the rest of the drawing: three rings on the floor
   *  around each machine that spread outwards, and four wavy lines rising from each motor. Hidden until
   *  a view is chosen; their strength is set in paint() from the machine's own cards. */
  private buildOverlays() {
    const ringGeo = new THREE.RingGeometry(0.985, 1, 72);
    ringGeo.rotateX(-Math.PI / 2);
    // heat rises from each motor as horizontal rings that widen and fade, like haze seen from above;
    // rings read at any distance, where a thin line would vanish
    const heatGeo = new THREE.RingGeometry(0.72, 1, 56);
    heatGeo.rotateX(-Math.PI / 2);
    for (const [id, rig] of this.rigs) {
      const rings: THREE.Mesh[] = [];
      const size = rig.bb.getSize(new THREE.Vector3());
      const r0 = Math.max(size.x, size.z) / 2 + 0.15;
      for (let k = 0; k < 3; k++) {
        const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: COL.ink, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
        m.position.set(rig.center.x, 0.012, rig.center.z);
        m.scale.setScalar(r0);
        m.userData.r0 = r0;
        m.visible = false;
        m.raycast = () => {};
        m.renderOrder = 3;
        this.scene.add(m);
        rings.push(m);
      }
      const heat: THREE.Mesh[] = [];
      const top = rig.motor ? rig.motor.box.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.06, 0)) : rig.center.clone().setY(rig.bb.max.y);
      for (let k = 0; k < 4; k++) {
        const l = new THREE.Mesh(heatGeo, new THREE.MeshBasicMaterial({ color: COL.ink, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
        l.position.copy(top);
        l.visible = false;
        l.raycast = () => {};
        l.renderOrder = 3;
        this.scene.add(l);
        heat.push(l);
      }
      this.overlays.set(id, { rings, heat, heatBase: top, reading: { vel: 0, tmp: 0, scored: 0 } });
    }
  }

  /** Stock and work in progress by the left wall: warp beams, cloth rolls on a pallet, crates of pirns. */
  private buildStock() {
    const yarn = this.mat(COL.yarn, { roughness: 0.95 }), cloth = this.mat(COL.cloth, { roughness: 0.95 });
    const flange = this.mat(0x7b858d, { roughness: 0.5, metalness: 0.45 }), wood = this.mat(COL.wood, { roughness: 0.9 });
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Group();
      beam.add(this.cylX(0.2, 2.2, yarn, 28));
      for (const sx of [-1.12, 1.12]) { const f = this.cylX(0.27, 0.03, flange, 32); f.position.x = sx; beam.add(f); }
      beam.rotation.y = Math.PI / 2;
      beam.position.set(-8.55 + (i === 2 ? 0.27 : i * 0.55), i === 2 ? 0.73 : 0.27, 2.3);
      this.scene.add(beam);
    }
    const pallet = this.boxes([[1.2, 0.12, 1.0, -8.5, 0.06, -3.4]], wood);
    this.scene.add(pallet);
    for (let i = 0; i < 4; i++) {
      const roll = this.cylX(0.17, 1.1, cloth, 28);
      roll.position.set(-8.5, 0.3 + (i > 1 ? 0.32 : 0), -3.65 + (i % 2) * 0.38 + (i > 1 ? 0.19 : 0));
      this.scene.add(roll);
    }
    const crates: number[][] = [[0.6, 0.36, 0.42, -8.4, 0.18, -0.6], [0.6, 0.36, 0.42, -8.4, 0.54, -0.6], [0.6, 0.36, 0.42, -8.4, 0.18, -0.1]];
    this.scene.add(this.boxes(crates, wood));
  }

  private beltBetween(group: THREE.Group, x: number, p1: [number, number], r1: number, p2: [number, number], r2: number, width = 0.02) {
    const dz = p2[0] - p1[0], dy = p2[1] - p1[1];
    const d = Math.hypot(dz, dy), phi = Math.atan2(dy, dz), a = Math.acos((r1 - r2) / d);
    for (const s of [1, -1]) {
      const th = phi + s * a;
      const t1 = [p1[0] + r1 * Math.cos(th), p1[1] + r1 * Math.sin(th)];
      const t2 = [p2[0] + r2 * Math.cos(th), p2[1] + r2 * Math.sin(th)];
      const len = Math.hypot(t2[0] - t1[0], t2[1] - t1[1]);
      const b = this.box(width, 0.012, len, COL.belt);
      b.position.set(x, (t1[1] + t2[1]) / 2, (t1[0] + t2[0]) / 2);
      b.rotation.x = Math.atan2(-(t2[1] - t1[1]), t2[0] - t1[0]);
      b.userData.noEdges = true;
      group.add(b);
    }
  }

  private spokedWheel(r: number, c: number) {
    const w = new THREE.Group();
    const rim = new THREE.TorusGeometry(r, 0.024, 8, 44);
    rim.rotateY(Math.PI / 2);
    w.add(this.mesh(rim, c));
    for (let i = 0; i < 4; i++) {
      const s = this.box(0.03, r * 2, 0.024, c);
      s.rotation.x = (i * Math.PI) / 4;
      w.add(s);
    }
    w.add(this.cylX(0.05, 0.08, c, 16));
    return w;
  }

  /** A TEFC induction motor with its drive-end bearing modelled inside for x-ray inspection. */
  private motor(len = 0.34, r = 0.15, withSpall = false): MotorRig {
    const g = new THREE.Group();
    const axisY = r + 0.05;
    const meshes: THREE.Mesh[] = [];
    const add = (m: THREE.Mesh) => { g.add(m); meshes.push(m); return m; };
    const base = add(this.box(len * 0.9, 0.04, r * 2.2, COL.frame));
    base.position.y = 0.02;
    const body = add(this.cylX(r, len, COL.motor, 32));
    body.position.y = axisY;
    for (const x of [-len * 0.3, 0, len * 0.3]) {
      const band = add(this.cylX(r + 0.008, 0.012, COL.motor, 32));
      band.position.set(x, axisY, 0);
      band.userData.noEdges = true;
    }
    const bell = add(this.cylX(r * 0.86, 0.04, COL.motor, 28));
    bell.position.set(-len / 2 - 0.02, axisY, 0);
    const cowl = add(this.cylX(r * 0.96, 0.1, 0x5a6670, 28));
    cowl.position.set(len / 2 + 0.05, axisY, 0);
    const box = add(this.box(0.1, 0.07, 0.12, COL.motor));
    box.position.set(0, 2 * r + 0.07, 0);
    // cooling fins along the frame, as a TEFC motor has them
    const fins: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) > 0.92 && Math.cos(a) > 0) continue; // the terminal box sits on top
      const fg = new THREE.BoxGeometry(len * 0.78, 0.02, 0.006);
      fg.translate(0, r + 0.008, 0);
      fg.rotateX(a);
      fg.translate(0, axisY, 0);
      fins.push(fg);
    }
    const finMesh = add(new THREE.Mesh(mergeGeometries(fins), this.mat(COL.motor)));
    finMesh.castShadow = true;
    finMesh.userData.noEdges = true;
    fins.forEach((f) => f.dispose());
    // the nameplate on the terminal box: what the owner photographs at onboarding
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.05), new THREE.MeshStandardMaterial({ map: this.plateTex(), roughness: 0.35, metalness: 0.5 }));
    plate.position.set(0, 2 * r + 0.07, 0.0605);
    plate.userData.noEdges = true;
    g.add(plate);
    // the NAADI kit: a small box clamped on the drive-end housing, with a status light
    const kit = this.box(0.07, 0.04, 0.055, this.mat(0xf2f3ef, { roughness: 0.4 }));
    kit.position.set(-len / 2 - 0.02, axisY + r * 0.86 + 0.02, 0);
    kit.userData.noEdges = true;
    g.add(kit);
    const led = new THREE.MeshStandardMaterial({ color: 0x2a3034, emissive: 0x000000, emissiveIntensity: 1.6, roughness: 0.3 });
    const ledMesh = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), led);
    ledMesh.position.set(-len / 2 - 0.02, axisY + r * 0.86 + 0.026, 0.029);
    g.add(ledMesh);
    const shaft = this.cylX(0.02, 0.12, this.steel(), 12);
    shaft.position.set(-len / 2 - 0.09, axisY, 0);
    g.add(shaft);
    // the drive-end bearing: rings, the shed's own count of balls, and (on the hero) the spall
    const bearing = new THREE.Group();
    bearing.position.set(-len / 2 - 0.02, axisY, 0);
    bearing.visible = false;
    const pitch = 0.045, ball = 0.0095;
    const ring = (rad: number, tube: number) => {
      const t = new THREE.TorusGeometry(rad, tube, 10, 48);
      t.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(t, this.mat(COL.steel, { roughness: 0.35, metalness: 0.7 }));
      m.userData.noEdges = true;
      return m;
    };
    bearing.add(ring(pitch + ball + 0.005, 0.006), ring(pitch - ball - 0.005, 0.006));
    const balls = new THREE.Group();
    const nb = activeBearing().n;
    for (let i = 0; i < nb; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(ball, 16, 12), this.mat(0xe6e8ea, { roughness: 0.25, metalness: 0.8 }));
      const a = (i / nb) * Math.PI * 2;
      s.position.set(0, Math.cos(a) * pitch, Math.sin(a) * pitch);
      balls.add(s);
    }
    bearing.add(balls);
    let spall: THREE.Mesh | null = null;
    if (withSpall) {
      spall = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.016), new THREE.MeshBasicMaterial({ color: COL.act }));
      spall.position.set(0, -(pitch + ball + 0.003), 0);
      bearing.add(spall);
    }
    g.add(bearing);
    // small parts do not need to cast shadows; the frame merges into one mesh per material
    for (const x of [finMesh, plate, kit, ledMesh]) x.castShadow = false;
    const merged = this.mergeStatic(g, new Set<THREE.Object3D>([bell, cowl, box, plate, kit, ledMesh, shaft]));
    meshes.splice(0, meshes.length, ...merged.filter((m) => m.material !== plate.material), bell, cowl, box);
    const home = new Map<THREE.Object3D, THREE.Vector3>();
    for (const o of [bell, cowl, box, bearing]) home.set(o, o.position.clone());
    const frame = merged.filter((m) => m.material !== plate.material);
    home.set(shaft, shaft.position.clone());
    home.set(kit, kit.position.clone());
    return { group: g, meshes, bell, cowl, box, bearing, balls, spall, home, deLocal: bearing.position.clone(), led, frame, len, r, shaft, kit };
  }

  /** The motor nameplate, drawn once per shed: maker line, rating, speed and the drive-end bearing. */
  private plate: THREE.CanvasTexture | null = null;
  private plateTex() {
    if (this.plate) return this.plate;
    const c = document.createElement('canvas');
    c.width = 340; c.height = 200;
    const g = c.getContext('2d')!;
    g.fillStyle = '#c9cdc8'; g.fillRect(0, 0, 340, 200);
    g.strokeStyle = '#2a3034'; g.lineWidth = 6; g.strokeRect(6, 6, 328, 188);
    g.fillStyle = '#1b1f22';
    g.font = '700 30px system-ui, sans-serif'; g.fillText('3~ INDUCTION MOTOR', 20, 48);
    g.font = '600 26px system-ui, sans-serif';
    const shed = activeShed(), b = activeBearing();
    g.fillText(shed.motor, 20, 92);
    g.fillText(`${shed.rpm} r/min  ·  415 V  50 Hz`, 20, 130);
    g.fillText(`DE ${b.name}  ·  NDE ${b.nde}`, 20, 168);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    this.plate = t;
    return t;
  }

  private buildLoom(phase: number, withSpall: boolean) {
    const g = new THREE.Group();
    const anim: LoomAnim = { phase, rate: 2.4 };
    const shape = new THREE.Shape();
    shape.moveTo(-0.8, 0);
    for (const [x, y] of [[0.8, 0], [0.8, 0.1], [0.62, 0.1], [0.68, 0.96], [0.5, 1.02], [-0.52, 1.2], [-0.7, 1.16], [-0.64, 0.1], [-0.8, 0.1], [-0.8, 0]]) shape.lineTo(x, y);
    const hole = new THREE.Path();
    hole.absellipse(0, 0.52, 0.34, 0.25, 0, Math.PI * 2, true, 0);
    shape.holes.push(hole);
    const fg = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false, curveSegments: 24 });
    fg.rotateY(-Math.PI / 2);
    fg.translate(0.04, 0, 0);
    for (const sx of [-1.45, 1.45]) { const f = this.mesh(fg, COL.frame); f.position.x = sx; g.add(f); }
    const breast = this.box(2.84, 0.07, 0.12, COL.body);
    breast.position.set(0, 0.99, 0.6);
    const rest = this.cylX(0.045, 2.84, this.steel(), 18);
    rest.position.set(0, 1.18, -0.6);
    const beam = this.cylX(0.21, 2.6, COL.yarn, 36);
    beam.position.set(0, 0.52, -0.5);
    g.add(breast, rest, beam);
    for (const sx of [-1.32, 1.32]) { const fl = this.cylX(0.3, 0.03, this.steel(), 36); fl.position.set(sx, 0.52, -0.5); g.add(fl); }
    const roller = this.cylX(0.12, 2.6, COL.cloth, 32);
    roller.position.set(0, 0.44, 0.48);
    const cloth = this.box(2.6, 0.008, 0.27, COL.cloth);
    cloth.position.set(0, 0.985, 0.465);
    cloth.userData.noEdges = true;
    g.add(roller, cloth);
    const heddle = (z: number) => {
      const h = new THREE.Group();
      for (const y of [0.16, -0.16]) { const b = this.box(2.7, 0.03, 0.025, COL.body); b.position.y = y; h.add(b); }
      for (const x of [-1.35, 1.35]) { const s = this.box(0.03, 0.35, 0.025, COL.body); s.position.x = x; h.add(s); }
      h.position.set(0, 1.04, z);
      return h;
    };
    anim.hA = heddle(0.02);
    anim.hB = heddle(0.1);
    g.add(anim.hA, anim.hB);
    const N = 110;
    const pos = new Float32Array(N * 12);
    for (let i = 0; i < N; i++) {
      const x = -1.28 + (2.56 * i) / (N - 1), z = i % 2 ? 0.1 : 0.02;
      pos.set([x, 1.225, -0.6, x, 1.04, z, x, 1.04, z, x, 0.99, 0.33], i * 12);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    anim.warp = new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0xcfc9ba }));
    anim.warpN = N;
    g.add(anim.warp);
    const sley = new THREE.Group();
    sley.position.set(0, 0.3, 0.26);
    for (const x of [-1.2, 1.2]) { const s = this.box(0.04, 0.7, 0.04, COL.body); s.position.set(x, 0.35, 0); sley.add(s); }
    const race = this.box(2.9, 0.03, 0.12, COL.body);
    race.position.set(0, 0.68, -0.02);
    const reed = this.box(2.7, 0.13, 0.015, this.mat(COL.steel, { roughness: 0.4, metalness: 0.6, transparent: true, opacity: 0.55 }));
    reed.position.set(0, 0.76, -0.07);
    sley.add(race, reed);
    for (const x of [-1.52, 1.52]) { const sb = this.box(0.3, 0.1, 0.14, COL.frame); sb.position.set(x, 0.73, -0.02); sley.add(sb); }
    anim.shuttle = this.box(0.28, 0.035, 0.05, COL.wood);
    anim.shuttle.position.set(-1.4, 0.71, -0.02);
    sley.add(anim.shuttle);
    anim.sley = sley;
    g.add(sley);
    anim.wheel = this.spokedWheel(0.26, COL.frame);
    anim.wheel.position.set(1.62, 0.58, 0.12);
    g.add(anim.wheel);
    const mo = this.motor(0.34, 0.15, withSpall);
    mo.group.position.set(1.62 + 0.17 + 0.15 + 0.03, 0, -0.38);
    g.add(mo.group);
    const pulley = this.cylX(0.065, 0.05, this.steel(), 20);
    pulley.position.set(1.62, 0.2, -0.38);
    g.add(pulley);
    this.beltBetween(g, 1.62, [-0.38, 0.2], 0.065, [0.12, 0.58], 0.26);
    // parts that move together merge within their own group too; the shuttle travels inside the sley
    for (const grp of [anim.hA, anim.hB, anim.sley, anim.wheel]) if (grp) this.mergeStatic(grp, new Set<THREE.Object3D>(anim.shuttle ? [anim.shuttle] : []));
    const statics = this.mergeStatic(g, new Set<THREE.Object3D>([anim.hA!, anim.hB!, anim.sley!, anim.warp!, anim.wheel!, mo.group].filter(Boolean)));
    return { group: g, anim, motor: mo, statics };
  }

  private buildChakki(withSpall = false) {
    const g = new THREE.Group();
    const base = this.box(1.3, 0.55, 0.8, COL.chakki);
    base.position.y = 0.275;
    const plate = this.box(1.36, 0.04, 0.86, COL.frame);
    plate.position.y = 0.57;
    const casing = this.cylX(0.42, 0.38, COL.chakki, 40);
    casing.position.set(0, 0.98, 0);
    const face = this.cylX(0.37, 0.02, COL.stone, 40);
    face.position.set(-0.2, 0.98, 0);
    const throat = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.16, 16), COL.frame);
    throat.position.set(0, 1.44, 0);
    const hg = new THREE.CylinderGeometry(0.4, 0.08, 0.5, 4, 1, true);
    hg.rotateY(Math.PI / 4);
    const hopper = this.mesh(hg, this.mat(COL.body, { side: THREE.DoubleSide }));
    hopper.position.set(0, 1.76, 0);
    const gg = new THREE.CylinderGeometry(0.33, 0.08, 0.36, 4, 1);
    gg.rotateY(Math.PI / 4);
    const grain = this.mesh(gg, COL.grain);
    grain.position.set(0, 1.7, 0);
    grain.userData.noEdges = true;
    const spout = this.box(0.12, 0.07, 0.42, COL.frame);
    spout.position.set(0, 0.7, 0.52);
    spout.rotation.x = 0.55;
    const sack = this.mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.52, 24), COL.sack);
    sack.position.set(0, 0.26, 0.86);
    g.add(base, plate, casing, face, throat, hopper, grain, spout, sack);
    const anim: LoomAnim = { phase: 0, rate: 0 };
    anim.wheel = this.spokedWheel(0.3, COL.frame);
    anim.wheel.position.set(0.72, 0.98, 0);
    g.add(anim.wheel);
    const mo = this.motor(0.4, 0.17, withSpall);
    mo.group.position.set(0.72 + 0.2 + 0.15 + 0.03, 0, -0.95);
    g.add(mo.group);
    const pulley = this.cylX(0.08, 0.08, this.steel(), 20);
    pulley.position.set(0.72, 0.22, -0.95);
    g.add(pulley);
    this.beltBetween(g, 0.72, [-0.95, 0.22], 0.08, [0, 0.98], 0.3, 0.07);
    if (anim.wheel) this.mergeStatic(anim.wheel, new Set());
    const statics = this.mergeStatic(g, new Set<THREE.Object3D>([anim.wheel!, mo.group].filter(Boolean)));
    return { group: g, anim, motor: mo, statics };
  }

  private buildPump(withSpall = false) {
    const g = new THREE.Group();
    const plinth = this.box(1.2, 0.16, 0.56, COL.plinth);
    plinth.position.y = 0.08;
    const plate = this.box(1.06, 0.03, 0.42, COL.enamel);
    plate.position.y = 0.175;
    g.add(plinth, plate);
    const mo = this.motor(0.4, 0.15, withSpall);
    mo.group.position.set(-0.28, 0.16, 0);
    g.add(mo.group);
    const ay = 0.16 + 0.2;
    const coupling = this.cylX(0.075, 0.08, this.steel(), 20);
    coupling.position.set(0.02, ay, 0);
    const volute = this.cylX(0.21, 0.16, COL.enamel, 36);
    volute.position.set(0.2, ay, 0);
    const lg = new THREE.TorusGeometry(0.2, 0.035, 10, 36);
    lg.rotateY(Math.PI / 2);
    const lip = this.mesh(lg, COL.enamel);
    lip.position.set(0.2, ay, 0);
    lip.userData.noEdges = true;
    g.add(coupling, volute, lip);
    const pipe = (pts: number[][], r: number) => {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.1);
      const m = this.mesh(new THREE.TubeGeometry(curve, 64, r, 14, false), COL.pipe);
      m.userData.noEdges = true;
      return m;
    };
    g.add(pipe([[0.28, ay, 0], [0.5, ay, 0], [0.6, ay - 0.08, 0], [0.62, 0.12, 0], [0.62, -0.3, 0]], 0.06));
    g.add(pipe([[0.2, ay + 0.2, 0], [0.2, 1.3, 0], [0.2, 1.62, -0.12], [0.2, 1.68, -0.5], [0.2, 1.68, -2.4]], 0.05));
    const valve = this.box(0.13, 0.13, 0.13, COL.enamel);
    valve.position.set(0.2, 0.9, 0);
    const stem = this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), this.steel());
    stem.rotation.x = Math.PI / 2;
    stem.position.set(0.2, 0.9, 0.14);
    const hw = this.mesh(new THREE.TorusGeometry(0.07, 0.01, 8, 28), COL.frame);
    hw.position.set(0.2, 0.9, 0.22);
    g.add(valve, stem, hw);
    const statics = this.mergeStatic(g, new Set<THREE.Object3D>([mo.group]));
    return { group: g, anim: { phase: 0, rate: 0 } as LoomAnim, motor: mo, statics };
  }

  private buildMachines() {
    const rng = mulberry32(42);
    for (const def of this.opts.machines) {
      let built: { group: THREE.Group; anim: LoomAnim; motor?: MotorRig; statics?: THREE.Mesh[] };
      const spall = def.id === heroId() && activeFault().bearing;
      if (def.kind === 'loom') built = this.buildLoom(rng() * 10, spall);
      else if (def.kind === 'chakki') built = this.buildChakki(spall);
      else built = this.buildPump(spall);
      const g = built.group;
      g.position.set(...def.pos);
      g.userData.mid = def.id;
      this.scene.add(g);
      const edges: THREE.LineSegments[] = [];
      this.addEdges(g, this.edgeMat, edges);
      g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.mid = def.id; this.pickables.push(o); } });
      const bb = new THREE.Box3().setFromObject(g);
      this.rigs.set(def.id, {
        def, group: g, edges, bb, center: bb.getCenter(new THREE.Vector3()),
        foot: { x0: 0, x1: 0, z0: 0, z1: 0 }, anim: built.anim, motor: built.motor ?? null, statics: built.statics ?? [],
      });
    }
  }

  /** A pedestal fan: the stand-in for whatever the visitor's phone is listening to. */
  private buildLive() {
    const g = new THREE.Group();
    const base = this.mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.05, 36), COL.motor);
    base.position.y = 0.025;
    const pole = this.mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.02, 14), this.steel());
    pole.position.y = 0.56;
    const knob = this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 16), COL.motor);
    knob.position.y = 0.9;
    const housing = this.mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.2, 28), COL.motor);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 1.12, -0.09);
    const head = new THREE.Group();
    head.position.set(0, 1.12, 0.05);
    const ringG = (z: number) => {
      const t = this.mesh(new THREE.TorusGeometry(0.25, 0.006, 8, 64), this.steel());
      t.position.z = z;
      t.userData.noEdges = true;
      return t;
    };
    head.add(ringG(0.05), ringG(-0.05));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const w = this.mesh(new THREE.BoxGeometry(0.003, 0.25, 0.003), this.steel());
      w.position.set(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0.05);
      w.rotation.z = a - Math.PI / 2;
      w.userData.noEdges = true;
      head.add(w);
    }
    const blades = new THREE.Group();
    const hub = this.mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 24), COL.frame);
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);
    for (let i = 0; i < 3; i++) {
      const bl = this.mesh(new THREE.BoxGeometry(0.1, 0.19, 0.006), this.mat(COL.body, { side: THREE.DoubleSide }));
      const a = (i / 3) * Math.PI * 2;
      bl.position.set(Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0);
      bl.rotation.set(0, 0.35, a - Math.PI / 2);
      blades.add(bl);
    }
    head.add(blades);
    g.add(base, pole, knob, housing, head);
    g.position.copy(LIVE_POS);
    g.rotation.y = -0.2;
    g.visible = false;
    this.scene.add(g);
    const edges: THREE.LineSegments[] = [];
    this.addEdges(g, this.edgeMat, edges);
    g.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.userData.mid = LIVE_ID; this.pickables.push(o); } });
    g.visible = true;
    const bb = new THREE.Box3().setFromObject(g);
    g.visible = false;
    // the painted label, like the machine numbers, but LIVE
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const x = c.getContext('2d')!;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-anek').trim() || 'system-ui';
    x.fillStyle = 'rgba(23,25,28,.82)';
    x.font = `700 150px ${family}, system-ui, sans-serif`;
    x.fillText('LIVE', 8, 166);
    x.font = `600 44px ${family}, system-ui, sans-serif`;
    x.fillText('YOUR SENSOR', 14, 234);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
    label.rotation.x = -Math.PI / 2;
    label.position.set(LIVE_POS.x + 0.2, 0.004, LIVE_POS.z + 0.78);
    label.renderOrder = 2;
    label.raycast = () => {};
    label.visible = false;
    this.scene.add(label);
    this.live = { group: g, edges, blades, bb, center: bb.getCenter(new THREE.Vector3()), label, chain: [], slot0: 0, on: false, cards: [] };
  }

  private buildFigure() {
    const fig = new THREE.Group();
    const limb = (r: number, len: number, x: number, y: number, z: number, rz = 0) => {
      const l = this.mesh(new THREE.CapsuleGeometry(r, len, 4, 10), COL.motor);
      l.position.set(x, y, z);
      l.rotation.z = rz;
      fig.add(l);
    };
    limb(0.075, 0.62, -0.1, 0.4, 0);
    limb(0.075, 0.62, 0.1, 0.4, 0);
    limb(0.17, 0.42, 0, 1.08, 0);
    limb(0.055, 0.5, -0.26, 1.02, 0.02, 0.12);
    limb(0.055, 0.5, 0.26, 1.02, 0.02, -0.12);
    const head = this.mesh(new THREE.SphereGeometry(0.11, 20, 14), COL.motor);
    head.position.y = 1.6;
    fig.add(head);
    fig.position.set(3.9, 0, 2.45);
    fig.rotation.y = -0.5;
    this.scene.add(fig);
    this.figure = fig;
  }
  private figure: THREE.Group | null = null;
  /** the people modelled in Blender, with a slow breath and sway so the floor feels occupied */
  private people: { obj: THREE.Object3D; phase: number; baseY: number; rotY: number }[] = [];

  /** The weaver (scripts/blender/naadi_people.py), in place of the stand-in figure. */
  private async loadPeople(loader: { loadAsync: (u: string) => Promise<{ scene: THREE.Group }> }) {
    // one weaver at the loom; a second figure at the hero motor blocked it from every camera angle
    const weaver = await loader.loadAsync('/models/worker_weaver.glb').then((g) => g.scene).catch(() => null);
    if (this.disposed || !weaver) return;
    const prep = (o: THREE.Object3D) => {
      o.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        m.castShadow = true;
        m.receiveShadow = true;
        m.raycast = () => {};
        const mat = m.material as THREE.MeshStandardMaterial;
        if (mat) { mat.envMapIntensity = 0.7; mat.needsUpdate = true; }
      });
      return o;
    };
    if (weaver && this.figure) {
      const w = prep(weaver);
      w.position.copy(this.figure.position);
      w.rotation.y = this.figure.rotation.y + Math.PI;
      this.scene.add(w);
      this.figure.visible = false;
      this.people.push({ obj: w, phase: 0.3, baseY: w.position.y, rotY: w.rotation.y });
    }
  }

  private buildFloorPaint() {
    const cellGeo = new THREE.PlaneGeometry(0.21, 0.21);
    cellGeo.rotateX(-Math.PI / 2);
    for (const [id, rig] of this.rigs) {
      const snap = (v: number, f: (n: number) => number) => f(v / 0.25) * 0.25;
      const x0 = snap(rig.bb.min.x - 0.2, Math.floor), x1 = snap(rig.bb.max.x + 0.2, Math.ceil);
      const z0 = snap(rig.bb.min.z - 0.2, Math.floor), z1 = snap(rig.bb.max.z + 0.2, Math.ceil);
      const nx = Math.round((x1 - x0) / 0.25), nz = Math.round((z1 - z0) / 0.25);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
        const corner = (i < 3 || i > nx - 4) && (j < 3 || j > nz - 4);
        this.ringCells.push({ id, x: x0 + (i + 0.5) * 0.25, z: z0 + (j + 0.5) * 0.25, corner });
      }
      rig.foot = { x0, x1, z0, z1 };
      this.paintNumber(rig);
    }
    if (this.live) {
      const snap = (v: number, f: (n: number) => number) => f(v / 0.25) * 0.25;
      const b = this.live.bb;
      const x0 = snap(b.min.x - 0.2, Math.floor), x1 = snap(b.max.x + 0.2, Math.ceil);
      const z0 = snap(b.min.z - 0.2, Math.floor), z1 = snap(b.max.z + 0.2, Math.ceil);
      const nx = Math.round((x1 - x0) / 0.25), nz = Math.round((z1 - z0) / 0.25);
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
        const corner = (i < 2 || i > nx - 3) && (j < 2 || j > nz - 3);
        this.ringCells.push({ id: LIVE_ID, x: x0 + (i + 0.5) * 0.25, z: z0 + (j + 0.5) * 0.25, corner });
      }
    }
    this.ring = new THREE.InstancedMesh(cellGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), this.ringCells.length);
    this.ring.renderOrder = 1;
    this.ring.raycast = () => {};
    this.scene.add(this.ring);
  }

  private paintNumber(rig: Rig) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d')!;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-anek').trim() || 'system-ui';
    g.fillStyle = 'rgba(23,25,28,.82)';
    g.font = `700 168px ${family}, system-ui, sans-serif`;
    g.fillText(rig.def.tag, 8, 176);
    g.font = `600 46px ${family}, system-ui, sans-serif`;
    g.fillText(rig.def.kind.toUpperCase(), 14, 236);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(rig.foot.x0 + 0.62, 0.004, rig.foot.z1 + 0.42);
    plane.renderOrder = 2;
    plane.raycast = () => {};
    this.scene.add(plane);
  }

  private buildChains() {
    const n = this.rigs.size + (this.live ? 1 : 0);
    this.cards = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, 0.1, 0.008), new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 }), n * CHAIN);
    this.cards.castShadow = true;
    this.cards.raycast = () => {};
    this.holes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.027, 18), new THREE.MeshBasicMaterial({ color: COL.hole }), n * CHAIN * 8);
    this.holes.raycast = () => {};
    this.scene.add(this.cards, this.holes);
    const tmp = new THREE.Object3D();
    for (const rig of this.rigs.values()) {
      const top = 3.7, cx = rig.center.x, cz = rig.center.z - 0.05;
      const rod = this.cylX(0.014, 1.2, this.steel(), 10);
      rod.position.set(cx, top + 0.07, cz);
      rod.userData.noEdges = true;
      this.scene.add(rod);
      const lace: THREE.Vector3[] = [];
      for (let j = 0; j < CHAIN; j++) {
        // fan-folded like a jacquard chain, leaning back so the punched faces read from above
        tmp.position.set(cx, top - j * 0.094, cz + (j % 2 ? 0.014 : -0.014));
        tmp.rotation.set((j % 2 ? 0.24 : -0.24) - 0.32, 0, 0);
        tmp.updateMatrix();
        this.cardMats.push(tmp.matrix.clone());
        lace.push(new THREE.Vector3(0.49, 0, 0).applyMatrix4(tmp.matrix));
        for (let h = 0; h < 8; h++) this.holeMats.push(tmp.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-0.385 + h * 0.11, 0, 0.0045)));
      }
      for (const side of [1, -1]) {
        const pts = lace.map((p) => new THREE.Vector3(cx + (p.x - cx) * side, p.y, p.z));
        pts.unshift(new THREE.Vector3(pts[0].x, top + 0.07, cz));
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.5 }));
        l.raycast = () => {};
        this.scene.add(l);
      }
    }
    // the live chain hangs lower, over the fan, and fills from the bottom every two seconds
    if (this.live) {
      const L = this.live;
      L.slot0 = this.rigs.size * CHAIN;
      const top = 2.75, cx = L.center.x, cz = L.center.z;
      const rod = this.cylX(0.014, 1.2, this.steel(), 10);
      rod.position.set(cx, top + 0.07, cz);
      rod.userData.noEdges = true;
      rod.visible = false;
      this.scene.add(rod);
      L.chain.push(rod);
      const lace: THREE.Vector3[] = [];
      for (let j = 0; j < CHAIN; j++) {
        tmp.position.set(cx, top - j * 0.094, cz + (j % 2 ? 0.014 : -0.014));
        tmp.rotation.set((j % 2 ? 0.24 : -0.24) - 0.32, 0, 0);
        tmp.updateMatrix();
        this.cardMats.push(tmp.matrix.clone());
        lace.push(new THREE.Vector3(0.49, 0, 0).applyMatrix4(tmp.matrix));
        for (let h = 0; h < 8; h++) this.holeMats.push(tmp.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(-0.385 + h * 0.11, 0, 0.0045)));
      }
      for (const side of [1, -1]) {
        const pts = lace.map((p) => new THREE.Vector3(cx + (p.x - cx) * side, p.y, p.z));
        pts.unshift(new THREE.Vector3(pts[0].x, top + 0.07, cz));
        const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: COL.ink, transparent: true, opacity: 0.5 }));
        l.raycast = () => {};
        l.visible = false;
        this.scene.add(l);
        L.chain.push(l);
      }
    }
  }

  // ------------------------------------------------------------ state → paint
  private lit: Daylight = 'day';
  // the floor is unlit point paper, so the hour tints it directly
  private floorMat: THREE.MeshBasicMaterial | null = null;
  private catcherMat: THREE.ShadowMaterial | null = null;
  /** The light for the card on show, and the power cut's share of it (set in paint()). */
  private daylight() {
    const cut = this.powerCut;
    // the landing's hero keeps its one light; the floor follows the card on show
    if (this.opts.hero) { this.hemi.intensity = cut ? 0.85 : 1.2; return; }
    const d = daylightAt(this.index), L = LIGHTS[d], dark = d === 'night' || d === 'evening';
    this.lit = d;
    // after dark the "sun" is the tube lights, so a power cut takes most of it away
    this.hemi.intensity = L.hemi * (cut ? (dark ? 0.55 : 0.7) : 1);
    this.hemi.color.setHex(L.sky); this.hemi.groundColor.setHex(L.ground);
    this.sun.intensity = L.sun * (cut && dark ? 0.22 : 1);
    this.sun.color.setHex(L.sunCol); this.sun.position.set(...L.pos);
    this.renderer.setClearColor(L.paper, 1);
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color.setHex(L.paper);
    this.scene.environmentIntensity = L.env * (cut && dark ? 0.6 : 1);
    this.renderer.toneMappingExposure = L.exposure * (cut && dark ? 0.85 : 1);
    // a power cut after dark leaves the floor in the grey of the windows alone
    this.floorMat?.color.setHex(cut && dark ? 0xa7ada6 : L.floor);
    if (this.catcherMat) this.catcherMat.opacity = L.shadow;
  }
  /** What lights the floor now, for the page's stamp. */
  light() { return { daylight: this.lit, powerCut: this.powerCut }; }

  private paint() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const c3 = new THREE.Color();
    const colorOf: Record<State, number> = { normal: COL.card, watch: COL.watch, act: COL.act, off: COL.off };
    [...this.rigs.values()].forEach((rig, mi) => {
      for (let j = 0; j < CHAIN; j++) {
        const slot = mi * CHAIN + j;
        const k = this.index - (CHAIN - 1) + j;
        if (k < 0) {
          this.cards.setMatrixAt(slot, zero);
          for (let h = 0; h < 8; h++) this.holes.setMatrixAt(slot * 8 + h, zero);
          continue;
        }
        const c = this.cardAt(rig.def, k);
        this.cards.setMatrixAt(slot, this.cardMats[slot]);
        this.cards.setColorAt(slot, c3.setHex(colorOf[c.off ? 'off' : c.state]));
        for (let h = 0; h < 8; h++) this.holes.setMatrixAt(slot * 8 + h, c.holes[h] ? this.holeMats[slot * 8 + h] : zero);
      }
    });
    const L = this.live;
    if (L) {
      for (let j = 0; j < CHAIN; j++) {
        const slot = L.slot0 + j;
        const card = L.on ? L.cards[L.cards.length - CHAIN + j] : undefined;
        if (!card) {
          this.cards.setMatrixAt(slot, zero);
          for (let h = 0; h < 8; h++) this.holes.setMatrixAt(slot * 8 + h, zero);
          continue;
        }
        this.cards.setMatrixAt(slot, this.cardMats[slot]);
        this.cards.setColorAt(slot, c3.setHex(colorOf[card.state]));
        for (let h = 0; h < 8; h++) this.holes.setMatrixAt(slot * 8 + h, card.holes[h] ? this.holeMats[slot * 8 + h] : zero);
      }
    }
    this.cards.instanceMatrix.needsUpdate = true;
    if (this.cards.instanceColor) this.cards.instanceColor.needsUpdate = true;
    this.holes.instanceMatrix.needsUpdate = true;
    const tmp = new THREE.Object3D();
    this.ringCells.forEach((rc, i) => {
      let st: State = 'normal';
      if (rc.id === LIVE_ID) {
        st = L?.on ? L.cards[L.cards.length - 1]?.state ?? 'normal' : 'off';
      } else {
        const def = this.rigs.get(rc.id)!.def;
        const c = this.cardAt(def, this.index);
        st = c.off ? [...def.cards.slice(0, this.index + 1)].reverse().find((x) => !x.off)?.state ?? 'normal' : c.state;
      }
      let show = st === 'watch' || st === 'act';
      let hex = st === 'act' ? COL.act : COL.watch;
      if (rc.id === this.selected && rc.corner && st !== 'off') { show = true; hex = COL.ink; }
      tmp.position.set(rc.x, 0.006, rc.z);
      tmp.scale.setScalar(show ? 1 : 0);
      tmp.updateMatrix();
      this.ring.setMatrixAt(i, tmp.matrix);
      this.ring.setColorAt(i, c3.setHex(hex));
    });
    this.ring.instanceMatrix.needsUpdate = true;
    if (this.ring.instanceColor) this.ring.instanceColor.needsUpdate = true;
    for (const [id, rig] of this.rigs) for (const e of rig.edges) e.material = id === this.selected ? this.edgeSel : this.edgeMat;
    // the kit's light shows each machine's state; machines whose card is off stand still; in a power
    // cut the tube lights and fans go out as well (daylight still comes through the skylights)
    const reason = (this.index < N_PAST ? offReason(this.index) : null) ?? '';
    this.powerCut = /power cut/i.test(reason);
    this.stopped.clear();
    const ledHex: Record<State, number> = { normal: 0x1f8a55, watch: COL.watch, act: COL.act, off: 0x000000 };
    for (const [id, rig] of this.rigs) {
      const c = this.cardAt(rig.def, this.index);
      if (c?.off || c?.failed) this.stopped.add(id);
      if (rig.motor) {
        const st: State = !c || c.off ? 'off' : c.state;
        rig.motor.led.emissive.setHex(this.powerCut ? 0x000000 : ledHex[st]);
        rig.motor.led.emissiveIntensity = st === 'normal' ? 0.6 : 1.6;
      }
    }
    // the views' strength: how often velocity (channel 0) and temperature (channel 7) left normal
    for (const [id, o] of this.overlays) {
      const def = this.rigs.get(id)!.def;
      const recent = def.cards.slice(Math.max(0, this.index - 11), this.index + 1).filter((c) => !c.off);
      o.reading = { vel: recent.filter((c) => c.holes[0]).length, tmp: recent.filter((c) => c.holes[7]).length, scored: recent.length };
    }
    this.tubeMat.emissiveIntensity = this.powerCut ? 0 : 1.1;
    this.tubeMat.color.setHex(this.powerCut ? 0xb9bdb7 : 0xf6f8f4);
    this.daylight();
    if (L) for (const e of L.edges) e.material = this.selected === LIVE_ID ? this.edgeSel : this.edgeMat;
  }

  private setXray(m: MotorRig, on: boolean) {
    for (const mesh of m.meshes) {
      if (on) {
        mesh.userData.mat0 = mesh.userData.mat0 ?? mesh.material;
        const src = mesh.userData.mat0 as THREE.MeshStandardMaterial;
        const key = src.color.getHex();
        let x = this.xray.get(key);
        if (!x) { x = new THREE.MeshStandardMaterial({ color: key, transparent: true, opacity: 0.13, depthWrite: false, roughness: 0.6 }); this.xray.set(key, x); }
        mesh.material = x;
        mesh.castShadow = false;
      } else if (mesh.userData.mat0) {
        mesh.material = mesh.userData.mat0;
        mesh.castShadow = true;
      }
    }
    m.bearing.visible = on;
    if (!on) for (const [o, p] of m.home) o.position.copy(p);
  }

  // ------------------------------------------------------------ camera
  private flyTo(p1: THREE.Vector3, q1: THREE.Vector3, instant = false) {
    const dur = instant || this.opts.reducedMotion ? 0 : 380;
    this.fly = { t0: performance.now(), dur, p0: this.camera.position.clone(), q0: this.controls.target.clone(), p1, q1 };
    if (dur === 0) { this.camera.position.copy(p1); this.controls.target.copy(q1); this.fly = null; }
  }
  private focusMachine(id: string) {
    const rig = id === LIVE_ID ? this.live : this.rigs.get(id);
    if (!rig) return;
    const t = rig.center.clone();
    t.y = 0.9;
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const p = t.clone().add(dir.multiplyScalar(8.2));
    p.y = Math.max(p.y, 4.2);
    this.flyTo(p, t);
  }

  // ------------------------------------------------------------ input
  private ndc = new THREE.Vector2();
  private ray = new THREE.Raycaster();
  private pick(e: PointerEvent | MouseEvent): string | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(this.ndc, this.camera);
    const hit = this.ray.intersectObjects(this.pickables, false).find((h) => h.object.userData.mid !== LIVE_ID || this.live?.on);
    return hit ? (hit.object.userData.mid as string) : null;
  }
  private onDown = (e: PointerEvent) => { this.downAt = [e.clientX, e.clientY]; };
  private onUp = (e: PointerEvent) => {
    if (!this.downAt || Math.hypot(e.clientX - this.downAt[0], e.clientY - this.downAt[1]) > 5) return;
    const id = this.pick(e);
    if (id) this.opts.onSelect(id);
  };
  private onMove = (e: PointerEvent) => {
    if (e.buttons) return;
    const id = this.pick(e);
    if (id !== this.hoverId) { this.hoverId = id; this.renderer.domElement.style.cursor = id ? 'pointer' : ''; }
    this.opts.onHover(id);
  };
  private onLeave = () => { this.hoverId = null; this.opts.onHover(null); };
  private onDouble = (e: MouseEvent) => { const id = this.pick(e); if (id && this.canInspect(id)) { this.opts.onSelect(id); this.inspect(id); } };

  // ------------------------------------------------------------ loop
  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h || (w === this.lastW && h === this.lastH)) return;
    this.lastW = w;
    this.lastH = h;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    this.camera.aspect = w / h;
    this.camera.fov = w < 640 ? 40 : 30;
    this.camera.updateProjectionMatrix();
    this.composer?.setSize(w, h);
  }

  private frame = (time: number) => {
    // measure the real frame time (uncapped), smoothed; step quality down after two slow seconds
    const raw = time - this.lastFrame;
    if (raw > 0 && raw < 1000) this.frameMs = this.frameMs * 0.94 + raw * 0.06;
    if (this.running && time - this.bornAt > 3000) {
      if (this.frameMs > 30) { if (!this.slowSince) this.slowSince = time; else if (time - this.slowSince > 2000) this.stepDown(); }
      else this.slowSince = 0;
    }
    this.renderer.info.reset();
    const t = time / 1000;
    const dt = Math.min(0.05, Math.max(0, (time - this.lastFrame) / 1000));
    this.lastFrame = time;
    if (!this.opts.reducedMotion) {
      for (const p of this.people) {
        p.obj.scale.y = 1 + 0.006 * Math.sin(t * 1.6 + p.phase);
        p.obj.rotation.y = p.rotY + 0.035 * Math.sin(t * 0.4 + p.phase);
      }
      for (const f of this.fans) if (!this.powerCut) (f.userData.blades as THREE.Group).rotation.y -= dt * 2 * Math.PI * 0.55;
      for (const rig of this.rigs.values()) {
        if (this.stopped.has(rig.def.id)) continue;
        const a = rig.anim;
        if (a.wheel) a.wheel.rotation.x = -(t + a.phase) * (rig.def.kind === 'loom' ? 2 * Math.PI * a.rate : 5);
        if (!a.sley || !a.hA || !a.hB || !a.shuttle || !a.warp || !a.warpN) continue;
        const picks = (t + a.phase) * a.rate;
        const shed = 0.055 * Math.sin(Math.PI * picks);
        a.hA.position.y = 1.04 + shed;
        a.hB.position.y = 1.04 - shed;
        a.sley.rotation.x = 0.1 * Math.cos(2 * Math.PI * picks);
        const s = Math.min(1, Math.max(0, ((picks % 1) - 0.22) / 0.5));
        a.shuttle.position.x = (Math.floor(picks) % 2 ? 1 : -1) * (-1.4 + 2.8 * s);
        const p = a.warp.geometry.attributes.position.array as Float32Array;
        for (let i = 0; i < a.warpN; i++) { const y = 1.04 + (i % 2 ? -shed : shed); p[i * 12 + 4] = y; p[i * 12 + 7] = y; }
        a.warp.geometry.attributes.position.needsUpdate = true;
      }
    }
    if (this.live?.on && !this.opts.reducedMotion) this.live.blades.rotation.z -= dt * 2 * Math.PI * 3.2;
    // vibration: rings spread from the machine and fade, and the machine shakes, both in proportion to
    // how often its velocity channel left normal; heat: lines rise from the motor and fade, by temperature
    if (this.mode !== 'cards') {
      const still = this.opts.reducedMotion;
      for (const [id, o] of this.overlays) {
        const rig = this.rigs.get(id)!;
        const on = !this.stopped.has(id);
        const f = o.reading.scored ? (this.mode === 'vibration' ? o.reading.vel : o.reading.tmp) / o.reading.scored : 0;
        if (this.mode === 'vibration') {
          o.rings.forEach((r, k) => {
            const ph = still ? (k + 1) / 4 : (t * 0.7 + k / 3) % 1;
            r.scale.setScalar(r.userData.r0 * (1 + ph * (0.5 + 1.6 * f)));
            (r.material as THREE.MeshBasicMaterial).opacity = on ? (1 - ph) * (0.08 + 0.75 * f) : 0;
          });
          const amp = on && !still && !this.inspecting ? 0.014 * f : 0;
          rig.group.position.set(rig.def.pos[0] + amp * Math.sin(t * 2 * Math.PI * 9.3), rig.def.pos[1], rig.def.pos[2] + amp * 0.6 * Math.cos(t * 2 * Math.PI * 7.1));
        } else {
          o.heat.forEach((l, k) => {
            const ph = still ? (k + 1) / 5 : (t * 0.45 + k / 4) % 1;
            l.position.y = o.heatBase.y + ph * 1.9;
            l.scale.setScalar(0.2 + ph * (0.18 + 0.45 * f));
            (l.material as THREE.MeshBasicMaterial).opacity = (1 - ph) * Math.min(1, ph * 4) * (f > 0 ? 0.45 + 0.55 * f : 0.04);
          });
        }
      }
    }
    // inspection: the cage turns at FTF, slowed 40×; each ball crossing the spall flashes it for two frames
    if (this.inspecting) {
      const m = this.rigs.get(this.inspecting)?.motor;
      if (m) {
        if (!this.opts.reducedMotion) this.simT += dt / SLOW;
        const F = defectFactors();
        const cage = 2 * Math.PI * F.FTF * this.shaftHz * this.simT;
        m.balls.rotation.x = cage;
        if (m.spall) {
          const nb = activeBearing().n;
    for (let i = 0; i < nb; i++) {
            const a = cage + (i / 9) * Math.PI * 2;
            const rel = ((((a - Math.PI) % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
            if (this.lastPass[i] !== undefined && this.lastPass[i] < 0 && rel >= 0) this.flash = 2;
            this.lastPass[i] = rel;
          }
          (m.spall.material as THREE.MeshBasicMaterial).color.setHex(this.flash > 0 ? COL.ink : COL.act);
          m.spall.scale.setScalar(this.flash > 0 ? 1.6 : 1);
          if (this.flash > 0) this.flash -= 1;
        }
        // exploded view, linear travel with a hard stop
        const step = this.opts.reducedMotion ? 1 : dt / 0.38;
        this.exploded = this.explodeTarget > this.exploded ? Math.min(this.explodeTarget, this.exploded + step) : Math.max(this.explodeTarget, this.exploded - step);
        const off: [THREE.Object3D, THREE.Vector3][] = [
          [m.bell, new THREE.Vector3(-0.2, 0, 0)], [m.bearing, new THREE.Vector3(-0.11, 0, 0)],
          [m.cowl, new THREE.Vector3(0.2, 0, 0)], [m.box, new THREE.Vector3(0, 0.14, 0)],
        ];
        for (const [o, d] of off) o.position.copy(m.home.get(o)!).addScaledVector(d, this.exploded);
        if (m.guide && m.kit.visible) {
          const k = this.opts.reducedMotion ? 1 : Math.min(1, Math.floor(((performance.now() - this.guideAt) / 500) * 4) / 4);
          m.kit.position.copy(m.home.get(m.kit)!).add(new THREE.Vector3(0, 0.16 * (1 - k), 0));
        }
        // कंपन: the fault's motion on top, in the motor's own axes; reduced motion shows a still
        // diagram in the page instead (the motor stays at rest here)
        if (this.motion && !this.opts.reducedMotion) {
          this.motionT += dt;
          if (!m.groupHome) m.groupHome = m.group.position.clone();
          const p = motionAt(this.motion.family, this.motionT, this.motion.sev, this.shaftHz * 60, defectFactors());
          m.bell.position.x += p.bell[0]; m.bell.position.y += p.bell[1]; m.bell.position.z += p.bell[2];
          m.bearing.position.x += p.bell[0]; m.bearing.position.y += p.bell[1]; m.bearing.position.z += p.bell[2];
          m.shaft.position.copy(m.home.get(m.shaft)!).add(new THREE.Vector3(...p.shaft));
          m.group.position.copy(m.groupHome).add(new THREE.Vector3(...p.body).applyQuaternion(m.group.quaternion));
        }
      }
    }
    if (this.fly) {
      const k = this.fly.dur ? Math.min(1, (performance.now() - this.fly.t0) / this.fly.dur) : 1;
      this.camera.position.lerpVectors(this.fly.p0, this.fly.p1, k);
      this.controls.target.lerpVectors(this.fly.q0, this.fly.q1, k);
      if (k >= 1) this.fly = null;
    }
    this.controls.update();
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  };
}
