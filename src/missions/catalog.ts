import type { MissionInfo } from '../core/mission';
import { startCdma } from './cdma';
import { startFdm } from './fdm';
import { startSpread } from './spread';
import { startStat } from './stat';
import { startSync } from './sync';
import { startWdm } from './wdm';

export const MISSIONS: MissionInfo[] = [
  { id: 'fdm', letter: 'A', code: 'FDM', place: 'Menara ATC', sign: [2, 13.4, -6], start: startFdm },
  { id: 'wdm', letter: 'B', code: 'WDM', place: 'Pusat data', sign: [12.4, 5.6, -7], start: startWdm },
  { id: 'sync', letter: 'C', code: 'Sync TDM', place: 'Runway', sign: [14, 1, 9], start: startSync },
  { id: 'stat', letter: 'D', code: 'Stat TDM', place: 'Apron', sign: [-10, 1.8, 1.4], start: startStat },
  { id: 'spread', letter: 'E', code: 'Spread Spectrum', place: 'Pos radio', sign: [28.4, 7.8, -8.4], start: startSpread },
  { id: 'cdma', letter: 'F', code: 'CDMA', place: 'Terminal', sign: [-17, 6, -6.4], start: startCdma },
];
