/** Pulau bandara saat senja. Semua benda diam digabung menjadi dua mesh supaya ringan. */
import {
  AdditiveBlending, BackSide, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog,
  Group, HemisphereLight, InstancedMesh, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion,
  ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { createRng } from '../core/random';
import { TEAM } from '../core/team';
import { createBanner } from './banner';
import { createBirds } from './birds';
import { glow, Kit, lit } from './kit';
import { createPlane } from './plane';
import type { Stage } from './stage';

export const RUNWAY_Z = 9;
export const TOWER = new Vector3(2, 0, -6);
export const TOWER_ANTENNA = new Vector3(2, 12.6, -6);
/** Tempat parkir di apron untuk pesawat yang baru mendarat. */
export const stand = (i: number): Vector3 => new Vector3(-19 + i * 4.2, 0.62, 0.2);

const C = {
  grass: 0x3f7a63, grassDark: 0x35695a, cliff: 0x8a6a5c, cliffDark: 0x5d4a52, sand: 0xe0bd8c,
  asphalt: 0x2e3853, apron: 0x59668a, line: 0xf2f4fa, yellow: 0xffc72c,
  wall: 0xd9dff0, wallDark: 0xa9b4d0, roof: 0x46557f, steel: 0x7a88ad, navy: 0x26345a,
  window: 0xffd48a, cyan: 0x6fe3f5, red: 0xff5d5d, green: 0x67e0a0, wood: 0x5b4436, leaf: 0x2f6a58, leaf2: 0x4a8a66,
};

const coast = (inset: number): [number, number][] => {
  const rng = createRng(12);
  return Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2;
    const wob = 1 + (rng() - 0.5) * 0.05;
    // Superelips: persegi panjang dengan sudut membulat.
    const p = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
    return [p(Math.cos(a)) * (34 * wob - inset), p(Math.sin(a)) * (16.5 * wob - inset) + 0.5];
  });
};

function land(k: Kit): void {
  k.slab(coast(-1.1), 1.2, C.sand, -0.7);
  k.slab(coast(0), 3, C.cliffDark, -0.1);
  k.slab(coast(0.25), 1, C.cliff, 0.12);
  k.slab(coast(0.1), 0.35, C.grass, 0.36);
  for (const [x, z, w, d] of [[-24, -10, 12, 5], [20, -2, 14, 4], [-6, 13.6, 22, 1.8], [10, -12, 12, 3]] as const)
    k.box(w, 0.04, d, C.grassDark, x, 0.36, z);
}

function runway(k: Kit, g: Kit): void {
  const y = 0.38;
  k.box(60, 0.06, 5, C.asphalt, 0, y, RUNWAY_Z);
  k.box(54, 0.05, 1.9, C.asphalt, -1, y, 4.2);
  for (const x of [-25, -8, 10, 23]) k.box(1.9, 0.05, 5, C.asphalt, x, y, 6);
  for (let x = -20; x <= 20; x += 4) k.box(2, 0.03, 0.22, C.line, x, y + 0.06, RUNWAY_Z);
  for (const x of [-27.6, 27.6]) for (let i = -3; i <= 3; i++) if (i) k.box(2.4, 0.03, 0.3, C.line, x, y + 0.06, RUNWAY_Z + i * 0.6);
  k.box(54, 0.03, 0.1, C.yellow, -1, y + 0.05, 4.2);
  for (let x = -30; x <= 30; x += 2.5) for (const z of [-2.75, 2.75]) g.box(0.2, 0.2, 0.2, 0xfff0c4, x, y, RUNWAY_Z + z);
  for (let i = -3; i <= 3; i++) {
    g.box(0.24, 0.2, 0.24, C.green, 30.4, y, RUNWAY_Z + i * 0.7);
    g.box(0.24, 0.2, 0.24, C.red, -30.4, y, RUNWAY_Z + i * 0.7);
  }
  for (let x = -27; x <= 25; x += 3.2) g.box(0.14, 0.14, 0.14, 0x5b8dff, x, y, 3.1);
}

function terminal(k: Kit, g: Kit): void {
  k.box(26, 0.06, 5.6, C.apron, -11.5, 0.38, 0.4);
  for (let i = 0; i < 5; i++) k.box(0.12, 0.03, 3.4, C.yellow, -19 + i * 4.2, 0.44, 0.2);
  k.box(22, 0.5, 5.6, C.wallDark, -12, 0.38, -6.4);
  k.box(21, 2.5, 4.6, C.wall, -12, 0.88, -6.4);
  k.box(22.4, 0.35, 6, C.roof, -12, 3.38, -6.3);
  k.add(new CylinderGeometry(3.1, 3.1, 9, 14, 1, false, 0, Math.PI), C.roof, { p: [-12, 3.6, -6.4], r: [0, 0, Math.PI / 2], s: [0.62, 1, 1] });
  for (let i = 0; i < 14; i++) g.box(1.1, 1.5, 0.08, i % 5 === 3 ? 0xf2b26a : C.window, -21.2 + i * 1.42, 1.25, -4.08);
  for (let i = 0; i < 4; i++) {
    k.box(0.7, 0.6, 2.6, C.wallDark, -16.9 + i * 4.2, 1.1, -2.9);
    k.box(0.2, 0.9, 0.2, C.steel, -16.9 + i * 4.2, 0.4, -2);
  }
  // Ban bagasi di sisi kiri terminal
  k.box(4.4, 0.5, 1, C.navy, -25.2, 0.4, -5.2);
  [0xe5797b, 0x6fb7e9, 0xe9c46a].forEach((c, i) => k.box(0.7, 0.55, 0.6, c, -26.6 + i * 1.3, 0.9, -5.2));
}

function tower(k: Kit, g: Kit): void {
  const { x, z } = TOWER;
  k.box(5, 1.5, 4, C.wallDark, x, 0.38, z);
  k.box(5.3, 0.25, 4.3, C.roof, x, 1.88, z);
  for (let i = 0; i < 3; i++) g.box(0.9, 0.6, 0.08, C.window, x - 1.4 + i * 1.4, 0.9, z + 2.02);
  k.tube(0.95, 1.35, 6.2, C.wall, x, 1.9, z);
  k.tube(1.06, 1.1, 0.35, C.cyan, x, 5.4, z);
  k.tube(2.2, 1.0, 1.1, C.wallDark, x, 7.8, z);
  g.tube(2.35, 2.0, 1.3, 0x9fe9f7, x, 8.9, z);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.box(0.14, 1.36, 0.14, C.navy, x + Math.sin(a) * 2.2, 8.88, z + Math.cos(a) * 2.2, a);
  }
  k.tube(1.5, 2.65, 0.6, C.roof, x, 10.2, z);
  k.tube(0.07, 0.12, 1.9, C.steel, x, 10.8, z, 5);
  g.rock(0.2, C.red, { p: [x, 12.7, z] }, 1);
}

function dataCenter(k: Kit, g: Kit): void {
  k.box(9.4, 0.4, 6, C.wallDark, 14, 0.38, -7);
  k.box(5, 2.8, 5, C.navy, 12, 0.78, -7);
  k.box(3.2, 3.8, 5, 0x31426f, 16.4, 0.78, -7);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++)
    if ((i * 7 + r * 5) % 4) g.box(0.42, 0.14, 0.06, [0xff8b7b, 0x7ff0a8, 0x79b8ff][(i + r) % 3]!, 10.2 + i * 0.7, 1.2 + r * 0.55, -4.47);
  for (let i = 0; i < 3; i++) g.box(0.5, 2.8, 0.06, [0xff8b7b, 0x7ff0a8, 0x79b8ff][i]!, 15.5 + i * 0.9, 1.3, -4.47);
  for (let i = 0; i < 3; i++) k.tube(0.6, 0.6, 0.4, C.steel, 10.6 + i * 1.5, 3.58, -7.6);
}

function radioPost(k: Kit, g: Kit): void {
  k.box(4, 1.7, 3, C.wall, 25, 0.38, -7.2);
  k.box(4.3, 0.25, 3.3, C.roof, 25, 2.08, -7.2);
  g.box(1, 0.7, 0.08, C.window, 24.3, 1, -5.68);
  const dish = (x: number, z: number, s: number, ry: number) => {
    k.tube(0.16 * s, 0.3 * s, 1.5 * s, C.steel, x, 0.38, z);
    k.add(new SphereGeometry(1.25 * s, 10, 4, 0, Math.PI * 2, 0, 1), C.line, { p: [x, 0.38 + 1.9 * s, z], r: [Math.PI - 0.8, ry, 0] });
    g.rock(0.12 * s, C.cyan, { p: [x, 0.38 + 2.6 * s, z + 0.7 * s] });
  };
  dish(21.8, -3.6, 1, 0.3);
  dish(29, -4.4, 0.75, -0.4);
  for (let i = 0; i < 6; i++) k.box(0.9 - i * 0.12, 1.1, 0.9 - i * 0.12, i % 2 ? C.line : 0xe0685e, 28.4, 0.38 + i * 1.1, -8.4);
  g.rock(0.18, C.red, { p: [28.4, 7.2, -8.4] });
}

function hangars(k: Kit, g: Kit): void {
  for (const [x, c] of [[-29.6, 0xc9785f], [-29.6, 0x5f86b8]] as const) {
    const z = c === 0xc9785f ? -0.8 : -7.6;
    k.add(new CylinderGeometry(2.1, 2.1, 3.8, 12, 1, false, 0, Math.PI), c, { p: [x, 0.4, z], r: [Math.PI / 2, 0, Math.PI / 2], s: [1, 1, 1] });
    g.box(0.06, 1, 1.7, C.window, x + 1.95, 0.45, z);
  }
}

function trees(): InstancedMesh {
  const k = new Kit();
  k.tube(0.1, 0.14, 0.6, C.wood, 0, 0, 0, 5);
  k.add(new ConeGeometry(0.72, 1.2, 6), C.leaf, { p: [0, 1.05, 0] });
  k.add(new ConeGeometry(0.52, 1, 6), C.leaf2, { p: [0, 1.65, 0] });
  const rng = createRng(5);
  const spots: [number, number][] = [];
  for (let i = 0; i < 400 && spots.length < 95; i++) {
    const x = -31 + rng() * 62;
    spots.push([x, -14.4 + rng() * 3.2]);
  }
  const mesh = new InstancedMesh(k.geometry(), lit, spots.length);
  const m = new Matrix4();
  spots.forEach(([x, z], i) => {
    const s = 0.7 + rng() * 0.75;
    m.compose(new Vector3(x, 0.36, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rng() * 6), new Vector3(s, s, s));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = true;
  return mesh;
}

const HORIZON = 0xf0a184;
/** Senja saat mulai, malam saat semua misi selesai. Cahaya malam tetap cukup untuk membaca misi. */
const HOURS = {
  dusk: { low: HORIZON, mid: 0x6b5f9c, top: 0x16244c, sun: 0xffc9a0, sunPower: 2.9, air: 0xb9c8ff, airPower: 1.7 },
  night: { low: 0x46557f, mid: 0x232f5c, top: 0x0b1330, sun: 0xd3dcff, sunPower: 1.75, air: 0xaab6dc, airPower: 1.45 },
};

function sky(): Mesh<SphereGeometry, ShaderMaterial> {
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { low: { value: new Color(HORIZON) }, mid: { value: new Color(0x6b5f9c) }, top: { value: new Color(0x16244c) }, night: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 low, mid, top; uniform float night;
      float star(vec2 p){ vec2 i = floor(p); float h = fract(sin(dot(i, vec2(41.3, 289.1))) * 43758.5); vec2 f = fract(p) - .5; return step(.985, h) * smoothstep(.16, .0, length(f)); }
      void main(){
        float h = d.y;
        vec3 c = mix(low, mid, smoothstep(-.02, .16, h));
        c = mix(c, top, smoothstep(.12, .42, h));
        c += star(vec2(atan(d.x, d.z) * 60., h * 70.)) * smoothstep(.15, .35, h) * .8;
        float moon = distance(d, normalize(vec3(-.4, .135, -1.)));
        c += night * (vec3(.95, .93, .82) * smoothstep(.034, .031, moon) + vec3(.2, .25, .4) * smoothstep(.2, .03, moon));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const m = new Mesh(new SphereGeometry(300, 24, 16), mat);
  m.renderOrder = 2; // digambar terakhir, jadi hanya bagian yang terlihat yang dihitung
  return m;
}

function sea(): { mesh: Mesh; time: { value: number } } {
  const time = { value: 0 };
  const mat = new MeshLambertMaterial({ color: 0x2c5c8f, flatShading: true });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += sin(position.x * .34 + uTime * .7) * .28 + cos(position.y * .41 + position.x * .13 - uTime * .55) * .3;`);
  };
  const mesh = new Mesh(new PlaneGeometry(420, 420, 90, 90), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.75;
  mesh.renderOrder = 1;
  return { mesh, time };
}

function clouds(): InstancedMesh {
  const k = new Kit();
  ([[0, 0, 0, 1.5], [1.6, -0.2, 0.2, 1.1], [-1.5, -0.25, 0.1, 1], [0.5, 0.5, -0.4, 1.05]] as const).forEach(([x, y, z, r]) =>
    k.rock(r, 0xffd9cf, { p: [x, y, z], s: [1.2, 0.62, 1] }, 1));
  const mesh = new InstancedMesh(k.geometry(), new MeshLambertMaterial({ vertexColors: true, flatShading: true, transparent: true, opacity: 0.92 }), 9);
  return mesh;
}

export class Airport {
  readonly group = new Group();
  /** Pesawat hiasan di apron; disembunyikan saat misi memakai tempat parkirnya. */
  readonly parked = new Group();

  private readonly traffic = new Group();

  constructor(stage: Stage) {
    const { scene } = stage;
    const fog = new Fog(HORIZON, 95, 250);
    scene.fog = fog;

    const solid = new Kit();
    const bright = new Kit();
    land(solid);
    runway(solid, bright);
    terminal(solid, bright);
    tower(solid, bright);
    dataCenter(solid, bright);
    radioPost(solid, bright);
    hangars(solid, bright);
    const body = solid.mesh(lit);
    body.castShadow = body.receiveShadow = true;
    this.group.add(body, bright.mesh(glow), trees());

    [0xffc72c, 0xe0685e, 0x6fb7e9].forEach((c, i) => {
      const p = createPlane(c);
      p.position.copy(stand([0, 2, 3][i]!));
      p.rotation.y = Math.PI;
      this.parked.add(p);
    });
    this.group.add(this.parked);

    // Buih ombak di sekeliling pulau
    const foam = new Kit().slab(coast(-2), 0.1, 0xbfe3ee, 0).mesh(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.35 }));
    foam.position.y = -1.35;

    const water = sea();
    const dome = sky();
    const puffs = clouds();
    scene.add(this.group, water.mesh, dome, puffs, foam);

    const air = new HemisphereLight(0xb9c8ff, 0x4d4a6e, 1.7);
    scene.add(air);
    const sun = new DirectionalLight(0xffc9a0, 2.9);
    sun.position.set(-34, 30, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 26, bottom: -26, near: 5, far: 110 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.06;
    scene.add(sun);
    stage.renderer.shadowMap.needsUpdate = true;

    // Lampu hangat yang menyala di bangunan saat papannya disorot
    const lamp = new Mesh(new CylinderGeometry(5.4, 3.6, 9, 24, 1, true), new ShaderMaterial({
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, uniforms: { power: { value: 0 } },
      vertexShader: 'varying float k; varying vec3 n, v; void main(){ k = 1. - uv.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float k; varying vec3 n, v; uniform float power; void main(){ float soft = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(1., .78, .3, power * k * k * soft * soft * smoothstep(0., .12, 1. - k) * .6); }',
    }));
    lamp.scale.set(1, 1, 0.75);
    this.group.add(lamp);
    const birds = createBirds(stage);
    this.birds = birds;
    scene.add(birds);
    const tint = new Color();
    const blend = (target: Color, from: number, to: number) => target.set(from).lerp(tint.set(to), this.hour);
    const setHour = () => {
      const { dusk, night } = HOURS;
      const u = dome.material.uniforms as Record<'low' | 'mid' | 'top', { value: Color }> & { night: { value: number } };
      for (const k of ['low', 'mid', 'top'] as const) blend(u[k].value, dusk[k], night[k]);
      u.night.value = MathUtils.smoothstep(this.hour, 0.45, 1);
      fog.color.copy(u.low.value);
      blend(sun.color, dusk.sun, night.sun);
      blend(air.color, dusk.air, night.air);
      sun.intensity = MathUtils.lerp(dusk.sunPower, night.sunPower, this.hour);
      air.intensity = MathUtils.lerp(dusk.airPower, night.airPower, this.hour);
    };

    // Lampu sorot menara yang berputar
    const beamMat = new ShaderMaterial({
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
      vertexShader: 'varying float k; void main(){ k = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying float k; void main(){ gl_FragColor = vec4(1., .93, .75, k * k * .3); }',
    });
    const beam = new Group();
    for (const s of [1, -1]) {
      const cone = new Mesh(new ConeGeometry(1.5, 15, 12, 1, true), beamMat);
      cone.rotation.z = (s * Math.PI) / 2; // ujung runcing di lampu
      cone.position.x = s * 7.5;
      beam.add(cone);
    }
    this.beam = beam;
    beam.position.set(TOWER.x, 11.2, TOWER.z);
    this.group.add(beam);

    // Kendaraan yang hilir mudik di pinggir apron
    const cars = [0xffc72c, 0x67e0a0, 0xe0685e].map((c) => {
      const car = new Kit().box(1, 0.4, 0.55, c, 0, 0.08, 0).box(0.4, 0.3, 0.5, C.line, 0.2, 0.45, 0).mesh(lit);
      this.traffic.add(car);
      return car;
    });

    this.group.add(this.traffic);

    // Pesawat kecil yang mengitari pulau sambil menarik spanduk kelompok
    const tow = createBanner(createPlane(0x67e0a0), TEAM.label.toUpperCase());
    const visitor = tow.group;
    this.group.add(visitor);
    this.visitor = visitor;

    const m = new Matrix4();
    const q = new Quaternion();
    const pos = new Vector3();
    const scale = new Vector3();
    const rng = createRng(3);
    const drift = Array.from({ length: puffs.count }, () => ({ x: rng() * 150, y: 17 + rng() * 11, z: -58 - rng() * 34, s: 1.6 + rng() * 1.8 }));

    stage.onFrame((dt, t) => {
      water.time.value = t;
      if (Math.abs(this.hour - this.goal) > 0.001) {
        this.hour += (this.goal - this.hour) * (1 - Math.exp(-dt * 1.2));
        setHour();
      }
      const power = lamp.material.uniforms.power!;
      if (this.lit) lamp.position.copy(this.lit);
      power.value += ((this.lit ? 1 : 0) - power.value) * (1 - Math.exp(-dt * 9));
      lamp.visible = power.value > 0.01;
      dome.position.copy(stage.camera.position);
      foam.scale.setScalar(1 + Math.sin(t * 0.9) * 0.006);
      beam.rotation.y = t * 0.7;
      drift.forEach((c, i) => {
        c.x = (c.x + dt * 0.5) % 150;
        m.compose(pos.set(c.x - 75, c.y, c.z), q, scale.setScalar(c.s));
        puffs.setMatrixAt(i, m);
      });
      puffs.instanceMatrix.needsUpdate = true;
      cars.forEach((car, i) => {
        const p = (t * 0.06 * (1 + i * 0.2) + i * 0.4) % 2;
        const go = p < 1;
        car.position.set(-23 + (go ? p : 2 - p) * 44, 0.42, 2.65 + (go ? 0 : 0.0) - i * 0.02);
        car.rotation.y = go ? 0 : Math.PI;
      });
      const a = t * 0.11;
      // Di depan terbang rendah di atas laut, di belakang tinggi, supaya tidak menutupi bandara.
      visitor.position.set(Math.cos(a) * 36, 9.5 - Math.sin(a) * 7, Math.sin(a) * 26);
      visitor.rotation.y = Math.atan2(-Math.sin(a) * 36, Math.cos(a) * 26);
      tow.time.value = t;
    });
  }

  private hour = 0;
  private goal = 0;
  private lit: Vector3 | null = null;
  private birds: InstancedMesh;

  /** 0 = senja, 1 = malam. */
  setHour(part: number): void { this.goal = part; }

  /** Menyalakan lampu di dekat bangunan, atau mematikannya. */
  highlight(sign: readonly number[] | null): void {
    this.lit = sign && new Vector3(sign[0], 4.9, sign[2]);
  }

  private visitor: Group;
  private beam: Mesh | Group;

  /** Mode misi: apron dikosongkan dan pesawat hiasan disembunyikan. */
  setMission(on: boolean, flyers = !on): void {
    this.parked.visible = !on;
    this.visitor.visible = flyers;
    this.beam.visible = !on;
    this.birds.visible = flyers;
    if (on) this.lit = null;
    this.traffic.visible = !on;
  }
}

