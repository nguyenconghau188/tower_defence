import type { TowerDefinition } from '../sim/config';
import { getTowerName } from './strings';

export const symbols = {
  gatling: ['#ffd46c','M5 18h14M7 18v-4l6-6 4 4-6 6M13 8l5-5m-3 7 5-5m-3 7 5-5M4 21h16'],
  tank: ['#67ffe0','M4 14h16l2 3-2 3H4l-2-3zM6 14l2-5h7l2 5M14 9l7-5M6 17h1m4 0h2m4 0h1'],
  pulse: ['#93efff','M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3M3 7l18 10M3 17L21 7M3 10l4-1-1-4M21 14l-4 1 1 4M3 14l4 1-1 4M21 10l-4-1 1-4'],
  missile: ['#ff917e','M8 12Q13 3 21 3q0 8-9 13zM9 10H5l-3 4 6-1m6 2v4l-4 3 1-6M7 17l-4 4M15 8l1 1'],
  flame: ['#ffab65','M12 22C2 21 3 12 7 9l1 4Q13 8 10 2q7 3 6 11l3-4q5 11-7 13zM11 21l2-5 1 5'],
  railgun: ['#86bfff','M14 2L4 14h7l-1 8 10-13h-7z'],
  lance: ['#b6f969','M3 21L20 4M12 4h8v8M3 14l7 7M7 10l7 7M11 6l7 7'],
  laser: ['#ff86d6','M4 20L19 5M7 12l5 5M3 16l5 5M18 2v6m-3-3h6M5 6h4M7 4v4'],
};

export function decorateTower(button: HTMLButtonElement, def: TowerDefinition, index: number) {
  const [color, path] = symbols[def.type];
  button.style.setProperty('--tone', color);
  button.setAttribute('aria-keyshortcuts', String(index));
  button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg>
    <span><strong>${getTowerName(def.type)}</strong><em>${def.levels[0].cost} tiền · ${def.footprint.width}×${def.footprint.depth}</em><small></small></span><kbd>${index}</kbd>`;
}
