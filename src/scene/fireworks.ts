/** Kembang api kecil di depan kamera, sekitar 3 detik, lalu membersihkan dirinya sendiri. */
import { BufferAttribute, BufferGeometry, Color, Points, PointsMaterial, Vector3 } from 'three';
import { COLORS } from './props';
import type { Stage } from './stage';

const BURSTS = 6;
const SPARKS = 46;
const LIFE = 1.5;
const GAP = 0.32;

export function fireworks(stage: Stage): void {
  if (stage.calm) return;
  const cam = stage.camera;
  const ahead = new Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  const right = new Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
  const half = Math.tan((cam.fov * Math.PI) / 360) * 40;

  const total = BURSTS * SPARKS;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 4);
  const velocity = Array.from({ length: total }, () => new Vector3().randomDirection().multiplyScalar(half * (0.35 + Math.random() * 0.2)));
  const centres = Array.from({ length: BURSTS }, (_, b) => cam.position.clone()
    .addScaledVector(ahead, 40)
    .addScaledVector(right, half * cam.aspect * (-0.62 + (1.24 * ((b >> 1) + (b % 2) * 3)) / (BURSTS - 1)))
    .addScaledVector(up, half * (0.15 + 0.35 * Math.random())));
  const tints = centres.map((_, b) => new Color(COLORS[b % COLORS.length]!));

  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(positions, 3))
    .setAttribute('color', new BufferAttribute(colors, 4));
  const material = new PointsMaterial({
    size: half * 0.085, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 20;
  stage.scene.add(points);

  let clock = 0;
  const p = new Vector3();
  const off = stage.onFrame((dt) => {
    clock += dt;
    for (let i = 0; i < total; i++) {
      const b = Math.floor(i / SPARKS);
      const age = (clock - b * GAP) / LIFE;
      const alive = age > 0 && age < 1;
      p.copy(centres[b]!).addScaledVector(velocity[i]!, alive ? 1 - (1 - age) ** 3 : 0).addScaledVector(up, alive ? -age * age * half * 0.16 : 0);
      p.toArray(positions, i * 3);
      const light = alive ? Math.min(1, (1 - age) * 1.8) : 0;
      tints[b]!.toArray(colors, i * 4);
      colors[i * 4 + 3] = light;
    }
    geometry.attributes.position!.needsUpdate = true;
    geometry.attributes.color!.needsUpdate = true;
    if (clock < BURSTS * GAP + LIFE) return;
    off();
    points.removeFromParent();
    geometry.dispose();
    material.dispose();
  });
}
