import type { TowerSnapshot, TowerType } from '../sim/types';

export const towerScale = (type: TowerType) => type === 'tank' ? .544 : .64;

// Shared by the gallery geometry and in-game effects. Offsets are local to
// the animated head (or to the tank's moving barrel group).
export function towerLayout(type: TowerType, level: TowerSnapshot['level']) {
  const pair = level >= 3;
  switch (type) {
    case 'gatling': return { xs: pair ? [-.33,.33] : [0], y:0, z:.66 };
    case 'tank': return { xs: pair ? [-.14,.14] : [0], y:0, z:.285 };
    case 'missile': return { xs: pair ? [-.253,.253] : [0], y:.435, z:.387 };
    case 'pulse': return { xs:[0], y:.19, z:.58 };
    case 'lance': return { xs:[0], y:.16, z:.98 };
    case 'laser': return { xs:[0], y:.15, z:.728 };
    case 'flame': return { xs:[0], y:.11, z:.83 };
    case 'railgun': return { xs:[0], y:.89, z:0 };
    default: return { xs:[0], y:0, z:0 };
  }
}
