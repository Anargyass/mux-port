import type { Stage } from '../scene/stage';
import type { Airport } from '../scene/airport';

export interface MissionContext {
  stage: Stage;
  airport: Airport;
  /** Wadah panel kontrol di bawah layar. */
  panel: HTMLElement;
  /** Wadah teks di atas tampilan 3D. */
  hud: HTMLElement;
  seed: number;
  exit(): void;
  /** Main lagi dengan angka baru. */
  restart(): void;
}

export interface MissionInfo {
  id: string;
  letter: string;
  code: string;
  place: string;
  /** Titik papan nama di dunia 3D. */
  sign: [number, number, number];
  /** Kosong kalau misinya belum jadi. Mengembalikan fungsi pembersih. */
  start?: (ctx: MissionContext) => () => void;
}
