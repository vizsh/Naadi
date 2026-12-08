// Break it yourself (docs/34): a small motor driving a fan and, by a belt, a second pulley, drawn
// the way the shed is (paper, ink edges, colour only for watch and act). Every fault the visitor
// adds shows on the machine: coins on a blade make the shaft orbit, a shim turns the motor out of
// line and the belt flaps, loose bolts lift and the base rattles, grit flashes the bearing at its
// fault rate, wiped grease warms it. Clicking a part breaks it (onPick says which).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HEALTHY, MAX_AMOUNT, type Breaks } from './mix';

export type Part = 'blade' | 'bolt' | 'motor' | 'bearing';
const INK = 0x17191c, PAPER = 0xf3f4ef, WATCH = 0xd99a00, ACT = 0xc8372d;

export class BreakScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  private controls: OrbitControls;
  private ro: ResizeObserver;
  private b: Breaks = { ...HEALTHY };
  private rig = new THREE.Group();        // everything that rattles with loose bolts
  private motor = new THREE.Group();      // turns out of line with shims
  private spin = new THREE.Group();       // shaft, fan, pulley
  private orbit = new THREE.Group();      // the shaft's orbit under unbalance
  private driven = new THREE.Group();
  private belt: THREE.Mesh;
  private bolts: THREE.Mesh[] = [];
  private coins: THREE.Mesh[] = [];
  private shims: THREE.Mesh[] = [];
  private housing: THREE.Mesh;
  private housingMat: THREE.MeshStandardMaterial;
  private pickables: THREE.Object3D[] = [];
  private raf = 0;
  private t0 = performance.now();
  private ray = new THREE.Raycaster();
  private down: { x: number; y: number } | null = null;
  private edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55 });
  hover: Part | null = null;

  constructor(private host: HTMLElement, private opts: { reduced: boolean; onPick: (p: Part, index: number) => void; onHover?: (p: Part | null) => void }) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(PAPER);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.camera.position.set(1.05, 0.62, 1.15);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0.02, 0.16, 0);
    this.controls.enableDamping = !opts.reduced;
    this.controls.minDistance = 0.6; this.controls.maxDistance = 3.2;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xc9cec5, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(1.5, 2.5, 1.2);
    this.scene.add(sun);

    const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0.1, ...o });
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, p: [number, number, number], edges = true) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(...p);
      if (edges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), this.edgeMat));
      parent.add(mesh);
      return mesh;
    };
    // floor grid, drawn like the shed's
    const grid = new THREE.GridHelper(3, 30, 0xc9cec5, 0xdfe2da);
    this.scene.add(grid);
    this.scene.add(this.rig);
    // base plate and its four bolts
    add(this.rig, new THREE.BoxGeometry(0.62, 0.04, 0.34), mat(0x9ba19a), [0, 0.02, 0]);
    const boltGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.03, 6);
    for (const [x, z] of [[-0.2, -0.12], [0.2, -0.12], [-0.2, 0.12], [0.2, 0.12]]) {
      const bolt = add(this.rig, boltGeo, mat(0x6e746d, { metalness: 0.6, roughness: 0.4 }), [x, 0.05, z]);
      bolt.userData = { part: 'bolt', i: this.bolts.length };
      this.bolts.push(bolt); this.pickables.push(bolt);
    }
    // the motor: body, cooling fins, feet, terminal box; turns as one when shimmed
    this.rig.add(this.motor);
    this.motor.position.set(-0.04, 0, 0);
    const body = add(this.motor, new THREE.CylinderGeometry(0.085, 0.085, 0.26, 28).rotateZ(Math.PI / 2), mat(0x3f4a46), [0, 0.15, 0]);
    body.userData = { part: 'motor' };
    this.pickables.push(body);
    for (let i = 0; i < 8; i++) add(this.motor, new THREE.BoxGeometry(0.22, 0.008, 0.012), mat(0x3f4a46), [0, 0.15 + 0.088 * Math.cos((i / 8) * Math.PI * 2), 0.088 * Math.sin((i / 8) * Math.PI * 2)], false);
    add(this.motor, new THREE.BoxGeometry(0.2, 0.05, 0.16), mat(0x3f4a46), [0, 0.065, 0]);
    add(this.motor, new THREE.BoxGeometry(0.07, 0.05, 0.06), mat(0x515d58), [-0.02, 0.255, 0]);
    // the drive-end bearing housing: where grit and dry grease show
    this.housingMat = mat(0x8f968e, { metalness: 0.5, roughness: 0.35, emissive: 0x000000 });
    this.housing = add(this.motor, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24).rotateZ(Math.PI / 2), this.housingMat, [0.145, 0.15, 0]);
    this.housing.userData = { part: 'bearing' };
    this.pickables.push(this.housing);
    // shims, shown under the far foot as they are added
    for (let i = 0; i < MAX_AMOUNT; i++) {
      const s = add(this.motor, new THREE.BoxGeometry(0.05, 0.006, 0.17), mat(0xb9bdb7), [0.075, 0.043 - i * 0.007, 0]);
      s.visible = false; this.shims.push(s);
    }
    // shaft, fan and pulley: spin together inside the orbit group
    this.motor.add(this.orbit);
    this.orbit.position.set(0, 0.15, 0);
    this.orbit.add(this.spin);
    add(this.spin, new THREE.CylinderGeometry(0.011, 0.011, 0.5, 12).rotateZ(Math.PI / 2), mat(0xb9bdb7, { metalness: 0.8, roughness: 0.3 }), [0.08, 0, 0], false);
    add(this.spin, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16).rotateZ(Math.PI / 2), mat(0x6e746d), [0.3, 0, 0]);
    const bladeGeo = new THREE.BoxGeometry(0.008, 0.17, 0.06);
    bladeGeo.translate(0, 0.1, 0);
    for (let i = 0; i < 4; i++) {
      const blade = add(this.spin, bladeGeo, mat(0xd9dcd4), [0.3, 0, 0]);
      blade.rotation.x = (i / 4) * Math.PI * 2;
      blade.rotation.y = 0.35;
      blade.userData = { part: 'blade', i };
      this.pickables.push(blade);
      if (i === 0) for (let c = 0; c < MAX_AMOUNT; c++) {
        const coin = add(blade, new THREE.CylinderGeometry(0.014, 0.014, 0.004, 16).rotateZ(Math.PI / 2), mat(0xc9a23c, { metalness: 0.8, roughness: 0.3 }), [0.007 + c * 0.004, 0.17, 0], false);
        coin.visible = false; this.coins.push(coin);
      }
    }
    add(this.spin, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24).rotateZ(Math.PI / 2), mat(0x515d58), [-0.17, 0, 0]);
    // the driven pulley on its stand, and the belt between them
    this.rig.add(this.driven);
    this.driven.position.set(-0.21, 0.15, -0.0);
    add(this.rig, new THREE.BoxGeometry(0.04, 0.15, 0.05), mat(0x6e746d), [-0.29, 0.075, -0.23]);
    const dp = add(this.driven, new THREE.CylinderGeometry(0.065, 0.065, 0.03, 28).rotateZ(Math.PI / 2), mat(0x515d58), [-0.08, 0, -0.23]);
    dp.add(new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.11, 0.01), mat(0x3f4a46)));
    this.belt = add(this.rig, new THREE.TorusGeometry(0.13, 0.006, 6, 40).scale(1, 0.62, 1).rotateY(Math.PI / 2), mat(INK), [-0.24, 0.15, -0.115], false);
    this.belt.rotation.x = 0;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerup', this.onUp);
    el.addEventListener('pointermove', this.onMove);
    if (opts.reduced) this.controls.addEventListener('change', () => this.frame(performance.now()));
    this.raf = requestAnimationFrame(this.frame);
  }

  set(b: Breaks) {
    this.b = { ...b };
    this.coins.forEach((c, i) => { c.visible = i < b.unb; });
    this.shims.forEach((s, i) => { s.visible = i < b.aln; });
    this.motor.rotation.y = 0.07 * b.aln;
    this.bolts.forEach((bolt, i) => { bolt.position.y = i < b.lsn ? 0.075 : 0.05; });
    this.housingMat.color.setHex(b.lub ? (b.lub >= 2 ? ACT : WATCH) : 0x8f968e);
    if (this.opts.reduced) this.frame(performance.now());
  }

  /** Which part is under a point in the canvas (CSS px, relative to it). */
  partAt(x: number, y: number): { part: Part; i: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2((x / r.width) * 2 - 1, -(y / r.height) * 2 + 1), this.camera);
    for (const h of this.ray.intersectObjects(this.pickables, false)) {
      const d = h.object.userData as { part?: Part; i?: number };
      if (d.part) return { part: d.part, i: d.i ?? 0 };
    }
    return null;
  }

  private onDown = (e: PointerEvent) => { this.down = { x: e.clientX, y: e.clientY }; };
  private onUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return; // a drag orbits, a tap picks
    const r = this.renderer.domElement.getBoundingClientRect();
    const hit = this.partAt(e.clientX - r.left, e.clientY - r.top);
    if (hit) this.opts.onPick(hit.part, hit.i);
  };
  private onMove = (e: PointerEvent) => {
    const r = this.renderer.domElement.getBoundingClientRect();
    const hit = this.partAt(e.clientX - r.left, e.clientY - r.top);
    const p = hit?.part ?? null;
    this.renderer.domElement.style.cursor = p ? 'pointer' : 'grab';
    if (p !== this.hover) { this.hover = p; this.opts.onHover?.(p); }
  };

  private resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private frame = (now: number) => {
    const t = (now - this.t0) / 1000, b = this.b, still = this.opts.reduced;
    // the shaft turns at 2 rev/s on screen (the real 24 rev/s would blur)
    const th = still ? 0.6 : t * Math.PI * 4;
    this.spin.rotation.x = th;
    this.driven.rotation.x = th * 0.69;
    // unbalance: the shaft orbits once a turn, more with every coin
    const orb = 0.0032 * b.unb;
    this.orbit.position.y = 0.15 + orb * Math.sin(th);
    this.orbit.position.z = orb * Math.cos(th);
    // looseness: the base lifts and knocks twice a turn
    this.rig.position.y = b.lsn ? 0.0022 * b.lsn * Math.abs(Math.sin(th)) ** 6 : 0;
    this.rig.rotation.z = b.lsn ? 0.004 * b.lsn * Math.sin(2 * th) ** 9 : 0;
    // misalignment: the belt flaps at twice the shaft speed
    this.belt.rotation.z = b.aln ? 0.025 * b.aln * Math.sin(2 * th) : 0;
    // grit: the bearing flashes at its fault rate, slowed with the shaft
    if (b.or && !still) this.housingMat.emissive.setHex(Math.sin(th * 3.58) > 0.85 ? ACT : 0x000000);
    else this.housingMat.emissive.setHex(b.or ? ACT : 0x000000);
    this.housingMat.emissiveIntensity = b.or ? 0.25 + 0.2 * b.or : 0;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (!still) this.raf = requestAnimationFrame(this.frame);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerup', this.onUp);
    el.removeEventListener('pointermove', this.onMove);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mm)) mm.forEach((x) => x.dispose()); else mm?.dispose();
    });
    this.renderer.dispose();
    el.remove();
  }
}
