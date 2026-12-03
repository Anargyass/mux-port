/** Pesawat kecil yang menarik spanduk. Tulisannya terbaca dari kedua sisi. */
import { CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, type Object3D } from 'three';
import { glow, Kit } from './kit';

const LENGTH = 15;
const HEIGHT = 1.9;

export function createBanner(plane: Object3D, text: string): { group: Group; time: { value: number } } {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * HEIGHT) / LENGTH);
  const g = canvas.getContext('2d')!;
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const draw = () => {
    g.fillStyle = '#ffc72c';
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#11131a';
    g.font = "700 88px 'B612', 'Segoe UI', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, canvas.width / 2, canvas.height / 2 + 5, canvas.width - 50);
    map.needsUpdate = true;
  };
  draw();
  void document.fonts.load("700 88px 'B612'").then(draw).catch(() => undefined);

  const time = { value: 0 };
  const material = new MeshBasicMaterial({ map, side: DoubleSide });
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      transformed.z += sin(position.x * .75 + uTime * 4.) * .24;`);
    // Sisi belakang dibalik supaya tulisannya tidak terbaca terbalik.
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>',
      'diffuseColor *= texture2D(map, gl_FrontFacing ? vMapUv : vec2(1. - vMapUv.x, vMapUv.y));');
  };
  const cloth = new Mesh(new PlaneGeometry(LENGTH, HEIGHT, 24, 1), material);
  cloth.rotation.y = Math.PI / 2;
  cloth.position.z = -5.2 - LENGTH / 2;

  const group = new Group();
  group.add(plane, cloth, new Kit().box(0.06, 0.06, 3.6, 0xf2f4fa, 0, 0, -3.4).mesh(glow));
  return { group, time };
}
