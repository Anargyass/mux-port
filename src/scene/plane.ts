import { CapsuleGeometry, CylinderGeometry, ExtrudeGeometry, Mesh, Shape, type BufferGeometry } from 'three';
import { Kit, lit } from './kit';

function wing(span: number, root: number, tip: number, sweep: number, thickness: number): BufferGeometry {
  const s = new Shape();
  s.moveTo(0, root / 2);
  s.lineTo(span, root / 2 - sweep);
  s.lineTo(span, root / 2 - sweep - tip);
  s.lineTo(0, -root / 2);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
}

/** Pesawat low-poly, hidung menghadap +z. Ekor dan mesin memakai warna kanal. */
export function createPlane(livery: number): Mesh {
  const k = new Kit();
  const white = 0xf3f5fb;
  k.add(new CapsuleGeometry(0.46, 2.7, 4, 10), white, { r: [Math.PI / 2, 0, 0] });
  k.add(new CylinderGeometry(0.465, 0.465, 0.5, 10), livery, { p: [0, 0, -0.95], r: [Math.PI / 2, 0, 0] });
  k.add(new CapsuleGeometry(0.3, 0.2, 2, 6), 0x22304f, { p: [0, 0.2, 1.5], r: [Math.PI / 2, 0, 0], s: [1.05, 1, 0.8] });
  for (const side of [1, -1]) {
    k.add(wing(2.5, 1.05, 0.42, 1.0, 0.09), 0xd9e0ef, { p: [0, -0.12, 0.1], r: [Math.PI / 2, side > 0 ? 0 : Math.PI, 0] , s: [1, side > 0 ? 1 : 1, 1] });
    k.add(new CylinderGeometry(0.2, 0.16, 0.7, 8), livery, { p: [side * 0.95, -0.34, 0.2], r: [Math.PI / 2, 0, 0] });
  }
  k.add(wing(1.15, 0.8, 0.45, 0.55, 0.09), livery, { p: [0.045, 0.3, -1.45], r: [0, -Math.PI / 2, Math.PI / 2] });
  return k.mesh(lit);
}
