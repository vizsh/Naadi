// The fault simulator's 3D bearing: a drive-end bearing face-on, turning 40 times slower than
// life, showing what each fault physically is. The balls orbit at the cage frequency; a spall on
// the outer race sits in the load zone and flashes each time a ball crosses it; an inner-race
// spall turns with the shaft; starved grease tints the races and adds heat shimmer; unbalance
// puts a heavy spot on the shaft and makes it orbit; misalignment tilts the shaft; looseness
// rattles the whole housing at shaft rate. Severity scales each from invisible to unmistakable.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Family } from '@/lib/model/setup';

const SLOW = 40;
const INK = 0x17191c, ACT = 0xc8372a, STEEL = 0xc3c8cc;

export interface SimParams { family: Family; severity: number; rpm: number; ftf: number; balls: number }

export class SimBearing {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  private controls: OrbitControls;
  private housing = new THREE.Group();
  private outer: THREE.Mesh;
  private inner = new THREE.Group();
  private cage = new THREE.Group();
  private shaft = new THREE.Group();
  private outerPit: THREE.Mesh;
  private innerPit: THREE.Mesh;
  private heavy: THREE.Mesh;
  private ringMat: THREE.MeshStandardMaterial;
  private pitMat: THREE.MeshStandardMaterial;
  private balls: THREE.Mesh[] = [];
  private raf = 0;
  private t0 = performance.now();
  private flash = 0;
  private visible = true;
  private io: IntersectionObserver;
  private ro: ResizeObserver;
  p: SimParams = { family: 'bpfo', severity: 0.5, rpm: 1437, ftf: 0.4, balls: 9 };

  constructor(private host: HTMLElement, private reduced: boolean) {
    const r = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.setClearColor(0xf3f4ef, 1);
    host.appendChild(r.domElement);
    this.r = r;
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d9d0, 1.0));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2, 3, 4);
    this.scene.add(key);

    const ring = (r0: number, r1: number, w: number, m: THREE.Material) => {
      const pts = [new THREE.Vector2(r0, -w / 2), new THREE.Vector2(r1, -w / 2), new THREE.Vector2(r1, w / 2), new THREE.Vector2(r0, w / 2), new THREE.Vector2(r0, -w / 2)];
      const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), m);
      mesh.rotation.x = Math.PI / 2; // axis toward the camera
      return mesh;
    };
    this.ringMat = new THREE.MeshStandardMaterial({ color: STEEL, metalness: 0.75, roughness: 0.28 });
    // the housing: a cast ring around the bearing, on point paper
    this.housing.add(ring(1.32, 1.75, 0.6, new THREE.MeshStandardMaterial({ color: 0x46525c, roughness: 0.6 })));
    this.outer = ring(1.0, 1.3, 0.42, this.ringMat);
    this.housing.add(this.outer);
    this.scene.add(this.housing);

    this.inner.add(ring(0.42, 0.66, 0.42, this.ringMat));
    this.housing.add(this.inner);
    this.pitMat = new THREE.MeshStandardMaterial({ color: 0x141516, roughness: 1, emissive: ACT, emissiveIntensity: 0 });
    // the outer-race spall, in the load zone at six o'clock
    this.outerPit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.3), this.pitMat);
    this.outerPit.position.set(0, -1.0, 0);
    this.housing.add(this.outerPit);
    // the inner-race spall turns with the shaft
    this.innerPit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.3), this.pitMat);
    this.innerPit.position.set(0, 0.665, 0);
    this.inner.add(this.innerPit);

    for (let i = 0; i < 9; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 24), new THREE.MeshStandardMaterial({ color: 0xe6e9eb, metalness: 0.9, roughness: 0.15 }));
      this.balls.push(b);
      this.cage.add(b);
    }
    this.housing.add(this.cage);

    // the shaft, with a heavy spot for unbalance
    const sm = new THREE.MeshStandardMaterial({ color: 0xa9adb0, metalness: 0.7, roughness: 0.35 });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 2.4, 48), sm);
    s.rotation.x = Math.PI / 2;
    this.shaft.add(s);
    const key2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.1), new THREE.MeshStandardMaterial({ color: 0xa08a52, metalness: 0.6, roughness: 0.4 }));
    key2.position.set(0, 0.4, 0.6);
    this.shaft.add(key2);
    this.heavy = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), new THREE.MeshStandardMaterial({ color: ACT, roughness: 0.5 }));
    this.heavy.position.set(0.25, 0.25, 1.15);
    this.shaft.add(this.heavy);
    this.inner.add(this.shaft);

    // ink registration marks, like the rest of the drawing
    const marks = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.RingGeometry(1.78, 1.8, 64)), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.25 }));
    this.scene.add(marks);

    this.camera.position.set(0.9, 0.7, 6.4);
    const c = new OrbitControls(this.camera, r.domElement);
    c.enablePan = false;
    c.minDistance = 3.5;
    c.maxDistance = 10;
    c.enableDamping = !reduced;
    this.controls = c;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.loop(); });
    this.io.observe(host);
    this.resize();
    this.loop();
  }

  set(p: Partial<SimParams>) { this.p = { ...this.p, ...p }; }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.r.domElement.style.width = '100%';
    this.r.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    cancelAnimationFrame(this.raf);
    if (!this.visible) return;
    this.raf = requestAnimationFrame(this.loop);
    const { family, severity: s, rpm, ftf } = this.p;
    const t = (performance.now() - this.t0) / 1000 / (this.reduced ? SLOW * 3 : SLOW);
    const fr = rpm / 60;
    const shaftA = 2 * Math.PI * fr * t, cageA = 2 * Math.PI * ftf * fr * t;
    this.inner.rotation.z = shaftA;
    this.cage.rotation.z = cageA;
    this.balls.forEach((b, i) => { const a = (i / 9) * Math.PI * 2; b.position.set(Math.cos(a) * 0.83, Math.sin(a) * 0.83, 0); });

    // what each fault is, scaled by severity
    const spall = family === 'bpfo' || family === 'bpfi';
    this.outerPit.visible = family === 'bpfo' && s > 0.04;
    this.innerPit.visible = family === 'bpfi' && s > 0.04;
    const size = 0.4 + 1.8 * s;
    this.outerPit.scale.set(size, 1, 1);
    this.innerPit.scale.set(size, 1, 1);
    this.heavy.visible = family === 'shaft1' && s > 0.04;
    this.heavy.scale.setScalar(0.6 + 1.4 * s);
    const dry = family === 'broadband' ? s : 0;
    this.ringMat.color.setRGB(0.76 - 0.2 * dry, 0.78 - 0.32 * dry, 0.8 - 0.45 * dry);
    this.ringMat.roughness = 0.28 + 0.5 * dry;
    // unbalance: the shaft orbits; misalignment: it tilts; looseness: the housing rattles
    const wob = family === 'shaft1' ? 0.09 * s : 0;
    this.inner.position.set(Math.cos(shaftA) * wob, Math.sin(shaftA) * wob, 0);
    this.shaft.rotation.x = family === 'shaft2' ? 0.22 * s * Math.sin(2 * shaftA) : 0;
    this.shaft.rotation.y = family === 'shaft2' ? 0.18 * s : 0;
    const rattle = family === 'harmonics' ? 0.06 * s : 0;
    this.housing.position.set(rattle * Math.sign(Math.sin(shaftA * 3)) * Math.abs(Math.sin(shaftA)), rattle * Math.abs(Math.sin(shaftA * 2)), 0);

    // a flash each time a ball crosses the spall
    if (spall && s > 0.04) {
      const defectA = family === 'bpfo' ? -Math.PI / 2 : Math.PI / 2 + shaftA;
      let near = Infinity;
      for (let i = 0; i < 9; i++) {
        const a = cageA + (i / 9) * Math.PI * 2;
        const d = Math.abs(Math.atan2(Math.sin(a - defectA), Math.cos(a - defectA)));
        near = Math.min(near, d);
      }
      if (near < 0.05) this.flash = 1;
    }
    this.flash *= 0.86;
    this.pitMat.emissiveIntensity = this.flash * (1.2 + 1.2 * s);
    this.controls.update();
    this.r.render(this.scene, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf);
    this.io.disconnect();
    this.ro.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mat = m.material as THREE.Material | undefined; mat?.dispose?.(); });
    this.r.dispose();
    this.r.domElement.remove();
  }
}
