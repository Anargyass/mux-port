/** Kawanan camar di atas laut, satu kali gambar untuk semuanya. */
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import type { Stage } from './stage';

const COUNT = 7;

export function createBirds(stage: Stage): InstancedMesh {
  // Dua sayap yang bertemu di badan; ujung sayap digerakkan di shader.
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([
    0, 0, 0.45, 0, 0, -0.3, 1.25, 0, -0.35,
    0, 0, 0.45, -1.25, 0, -0.35, 0, 0, -0.3,
  ]), 3));
  const time = { value: 0 };
  const material = new MeshBasicMaterial({ color: 0xf3f5fb, side: DoubleSide });
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.y += abs(position.x) * (.18 + .5 * sin(uTime * 5. + float(gl_InstanceID) * 1.7));`);
  };
  const birds = new InstancedMesh(geometry, material, COUNT);
  birds.frustumCulled = false;
  const one = new Object3D();
  stage.onFrame((_, t) => {
    if (!birds.visible) return;
    time.value = t;
    for (let i = 0; i < COUNT; i++) {
      const a = -t * 0.16 - i * 0.13 - (i % 2) * 0.05;
      one.position.set(-14 + Math.cos(a) * (19 + (i % 3) * 1.8), 8.5 + Math.sin(t * 0.5 + i) * 0.7 + (i % 3) * 0.8, 10 + Math.sin(a) * (11 + (i % 3)));
      one.rotation.set(0, Math.atan2(Math.sin(a) * 19, -Math.cos(a) * 11), 0.25);
      one.scale.setScalar(0.62);
      one.updateMatrix();
      birds.setMatrixAt(i, one.matrix);
    }
    birds.instanceMatrix.needsUpdate = true;
  });
  return birds;
}
