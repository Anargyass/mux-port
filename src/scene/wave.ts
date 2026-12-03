/** Gelombang radio dari menara ke pesawat: pita tipis yang selalu menghadap kamera. */
import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';

const geometry = new PlaneGeometry(1, 2, 170, 1);

export interface WaveLook {
  /** Jumlah puncak gelombang; frekuensi kanal lebih tinggi = lebih rapat. */
  cycles: number;
  noise: number;
  /** 0 = satu warna, 1 = bercampur penuh dengan warna pengganggu. */
  mix: number;
  other: number;
  opacity: number;
}

export class Wave {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly end = new Vector3();
  private target: WaveLook = { cycles: 8, noise: 0, mix: 0, other: 0xffffff, opacity: 0 };
  private u;

  constructor(start: Vector3, color: number) {
    this.u = {
      uA: { value: start }, uB: { value: this.end }, uTime: { value: 0 }, uCycles: { value: 8 }, uNoise: { value: 0 },
      uMix: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new Color(color) }, uOther: { value: new Color(color) },
    };
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, uniforms: this.u,
      vertexShader: `
        uniform vec3 uA, uB; uniform float uTime, uCycles, uNoise;
        varying float vT, vSide;
        float rnd(float n){ return fract(sin(n * 91.73) * 43758.5) - .5; }
        vec3 at(float t){
          vec3 d = normalize(uB - uA);
          vec3 n = normalize(vec3(-d.y, d.x, 0.));
          if (n.y < 0.) n = -n;
          float env = smoothstep(0., .12, t) * smoothstep(1., .88, t);
          float wave = sin((t * uCycles - uTime * 1.3) * 6.2832) * .55;
          float jump = rnd(floor(t * 64.) + floor(uTime * 16.) * 3.7) * uNoise * 2.1;
          return mix(uA, uB, t) + n * (wave + jump) * env;
        }
        void main(){
          vT = position.x + .5; vSide = position.y;
          vec4 p = modelViewMatrix * vec4(at(vT), 1.);
          vec4 q = modelViewMatrix * vec4(at(vT + .004), 1.);
          vec2 d = normalize(q.xy - p.xy + vec2(1e-5));
          p.xy += vec2(-d.y, d.x) * position.y * .2;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform vec3 uColor, uOther; uniform float uTime, uMix, uNoise, uOpacity;
        varying float vT, vSide;
        void main(){
          float edge = abs(vSide);
          float core = smoothstep(.55, .25, edge);
          float halo = (1. - edge) * .38;
          vec3 c = mix(uColor, uOther, step(.5, fract(vT * 11. - uTime * 1.6)) * uMix);
          c = mix(c, vec3(1.), core * .3);
          float hole = step(.5, fract(sin(floor(vT * 80.) * 12.98 + floor(uTime * 14.)) * 43758.5));
          float a = max(core, halo) * mix(1., .25 + .75 * hole, uNoise * .8);
          gl_FragColor = vec4(c, a * uOpacity * smoothstep(0., .05, vT) * smoothstep(1., .93, vT));
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  set(look: WaveLook): void {
    this.target = look;
    this.u.uOther.value.set(look.other);
    // Tidak dihaluskan: perubahan jumlah puncak yang pelan terlihat seperti gelombang melesat.
    this.u.uCycles.value = look.cycles;
  }

  update(dt: number, t: number): void {
    const k = 1 - Math.exp(-dt * 8);
    this.u.uTime.value = t % 600;
    this.u.uNoise.value += (this.target.noise - this.u.uNoise.value) * k;
    this.u.uMix.value += (this.target.mix - this.u.uMix.value) * k;
    this.u.uOpacity.value += (this.target.opacity - this.u.uOpacity.value) * k;
    this.mesh.visible = this.u.uOpacity.value > 0.01;
  }

  dispose(): void {
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
