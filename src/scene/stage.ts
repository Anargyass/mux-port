/** Renderer, kamera, putaran animasi, label HTML, dan kualitas otomatis. */
import { MathUtils, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three';

export interface Pose { eye: Vector3; look: Vector3; fov: number; /** Rasio layar minimum yang harus termuat. */ aspect: number }
const flat = (p: Pose): number[] => [...p.eye.toArray(), ...p.look.toArray(), p.fov, p.aspect];
type Frame = (dt: number, t: number) => void;

const RATIOS = [1.25, 1, 0.8, 0.65];

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 2, 1, 400);
  readonly renderer: WebGLRenderer;
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Rata-rata fps terakhir, untuk pengujian. */
  fps = 0;

  /** Tinggi bilah atas yang tidak boleh ditutup label. */
  topInset = 0;

  private frames = new Set<Frame>();
  private labels = new Map<HTMLElement, () => Vector3>();
  private pose: Pose = { eye: new Vector3(0, 40, 60), look: new Vector3(), fov: 30, aspect: 1.8 };
  /** Posisi kamera sekarang dan kecepatannya: mata, titik pandang, fov, rasio. */
  private now = flat(this.pose);
  private speed = this.now.map(() => 0);
  private ease = 0.42;
  private eye = new Vector3();
  private look = new Vector3();
  private pointer = { x: 0, y: 0 };
  private level = 0;
  private slow = 0;
  private size = { w: 1, h: 1 };
  private last = 0;
  private time = 0;
  private tmp = new Vector3();

  constructor(private host: HTMLElement, private labelHost: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Bayangan bangunan digambar sekali saja, bukan tiap frame.
    this.renderer.shadowMap.autoUpdate = false;
    host.append(this.renderer.domElement);
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    addEventListener('pointermove', (e) => {
      this.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / innerHeight) * 2 - 1;
    });
    this.renderer.setAnimationLoop((now) => this.tick(now));
  }

  onFrame(fn: Frame): () => void {
    this.frames.add(fn);
    return () => this.frames.delete(fn);
  }

  /** Menempelkan elemen HTML ke titik di dunia 3D. */
  label(el: HTMLElement, at: () => Vector3): () => void {
    this.labelHost.append(el);
    this.labels.set(el, at);
    return () => { this.labels.delete(el); el.remove(); };
  }

  /** Terbang ke sudut pandang baru. `ease` lebih besar berarti lebih lambat. */
  fly(pose: Pose, instant = false, ease = 0.42): void {
    this.pose = pose;
    this.ease = ease;
    if (!instant && !this.calm) return;
    this.now = flat(pose);
    this.speed.fill(0);
  }

  private glide(dt: number): void {
    const w = 2 / this.ease;
    const x = w * dt;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x ** 3);
    flat(this.pose).forEach((goal, i) => {
      const gap = this.now[i]! - goal;
      const push = (this.speed[i]! + w * gap) * dt;
      this.speed[i] = (this.speed[i]! - w * push) * decay;
      this.now[i] = goal + (gap + push) * decay;
    });
  }

  /** Memajukan waktu tanpa menunggu, untuk pengujian saat tab tidak terlihat. */
  advance(seconds: number): void {
    for (let t = 0; t < seconds; t += 0.04) this.step(0.04);
  }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.size = { w, h };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, RATIOS[this.level]!));
    this.renderer.setSize(w, h);
    if (this.last) this.step(0); // tanpa kedipan kosong
  }

  private watchSpeed(raw: number): void {
    if (raw > 0.25) return; // tab baru aktif lagi
    this.fps = MathUtils.lerp(this.fps || 60, 1 / Math.max(raw, 0.001), 0.04);
    this.slow = this.fps < 42 ? this.slow + raw : 0;
    if (this.slow > 2 && this.level < RATIOS.length - 1) {
      this.level++;
      this.slow = 0;
      this.resize();
    }
  }

  private tick(now: number): void {
    // Layar 120/144 Hz cukup digambar 60-72 kali per detik; laptop lebih dingin.
    if (now - this.last < 12) return;
    const raw = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    this.watchSpeed(raw);
    this.step(Math.min(raw, 0.06));
  }

  private step(dt: number): void {
    this.time += dt;

    this.glide(dt);
    this.eye.fromArray(this.now);
    this.look.fromArray(this.now, 3);
    const [fov, aspect] = this.now.slice(6) as [number, number];

    const cam = this.camera;
    cam.aspect = this.size.w / this.size.h;
    const widen = Math.max(1, aspect / cam.aspect);
    cam.fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov) / 2) * widen));
    cam.updateProjectionMatrix();
    const sway = this.calm ? 0 : 1.1;
    cam.position.copy(this.eye).add(this.tmp.set(this.pointer.x * sway, -this.pointer.y * sway * 0.5, 0));
    cam.lookAt(this.look);
    cam.updateMatrixWorld();

    for (const f of this.frames) f(dt, this.time);
    this.renderer.render(this.scene, cam);

    for (const [el, at] of this.labels) {
      const v = this.tmp.copy(at()).project(cam);
      const half = el.offsetWidth / 2 + 8;
      const x = MathUtils.clamp(((v.x + 1) / 2) * this.size.w, half, Math.max(half, this.size.w - half));
      const y = Math.max(el.offsetHeight + 8 + this.topInset, ((1 - v.y) / 2) * this.size.h);
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  }
}
