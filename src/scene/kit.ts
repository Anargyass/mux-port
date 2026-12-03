/** Alat kecil untuk menyusun model low-poly dari kode, lalu menggabungnya menjadi satu mesh. */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry,
  Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Shape, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type V3 = [number, number, number];
export interface Place { p?: V3; r?: V3; s?: V3 }

const color = new Color();

export class Kit {
  private parts: BufferGeometry[] = [];

  add(geometry: BufferGeometry, hex: number, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] }: Place = {}): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    g.deleteAttribute('uv');
    g.applyMatrix4(new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(...s)));
    color.set(hex);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) color.toArray(colors, i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  /** Kotak dengan y sebagai dasar. */
  box(w: number, h: number, d: number, hex: number, x: number, y: number, z: number, ry = 0): this {
    return this.add(new BoxGeometry(w, h, d), hex, { p: [x, y + h / 2, z], r: [0, ry, 0] });
  }

  /** Tabung atau kerucut dengan y sebagai dasar. */
  tube(top: number, bottom: number, h: number, hex: number, x: number, y: number, z: number, sides = 8): this {
    return this.add(new CylinderGeometry(top, bottom, h, sides), hex, { p: [x, y + h / 2, z] });
  }

  rock(radius: number, hex: number, place: Place, detail = 0): this {
    return this.add(new IcosahedronGeometry(radius, detail), hex, place);
  }

  /** Bidang datar dari titik (x, z), ditebalkan ke bawah dari y. */
  slab(points: [number, number][], thickness: number, hex: number, y: number): this {
    const shape = new Shape();
    points.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    return this.add(new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false }), hex, {
      p: [0, y - thickness, 0], r: [-Math.PI / 2, 0, 0],
    });
  }

  geometry(): BufferGeometry {
    const g = mergeGeometries(this.parts)!;
    this.parts.forEach((p) => p.dispose());
    this.parts = [];
    return g;
  }

  mesh(material: Material): Mesh { return new Mesh(this.geometry(), material); }
}

/** Dipakai bersama oleh semua model, jadi tidak ikut dibuang saat pindah misi. */
export const lit = new MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const glow = new MeshBasicMaterial({ vertexColors: true });

/** Warna sinyal yang tetap terang di malam hari, tetapi sisi-sisinya tetap terbaca sebagai benda 3D. */
export class SignalMaterial extends MeshLambertMaterial {
  constructor(hex: number, opacity = 1) {
    super({ flatShading: true, transparent: true, opacity });
    this.tint(hex);
  }

  tint(hex: number): void {
    this.color.set(hex).multiplyScalar(0.42);
    this.emissive.set(hex).multiplyScalar(0.62);
  }
}

/** Tabung kaca: tepinya lebih terang daripada tengahnya. */
export const glass = (hex: number, strength: number): ShaderMaterial => new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { color: { value: new Color(hex) }, strength: { value: strength } },
  vertexShader: `varying vec3 n, v;
    void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 n, v; uniform vec3 color; uniform float strength;
    void main(){ float rim = 1. - abs(dot(normalize(n), normalize(v)));
      gl_FragColor = vec4(color, strength * (.22 + .9 * rim * rim));
      #include <colorspace_fragment>
    }`,
});

/** Bayangan lembut di tanah, supaya benda terlihat berdiri di bandara. */
export const shade = (width: number, depth: number): Mesh => {
  const mesh = new Mesh(new PlaneGeometry(width, depth), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 k; void main(){ k = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 k; void main(){ gl_FragColor = vec4(.03, .05, .14, .5 * smoothstep(1., .25, length(k))); }',
  }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
};
