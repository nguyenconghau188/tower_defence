import type { Progress } from '../app/progress';
import type { SimEvent } from '../sim/types';
import { symbols } from './icons';
import { getTowerName } from './strings';

const slotIcon = ['#75f5cc', 'M4 21h16M6 21V10H4V4h4v3h3V4h2v3h3V4h4v6h-2v11M9 15l3-3 3 3m-3-3v6'];

export function rewardNotices(progress?: Progress) {
  const region = document.createElement('div');
  region.className = 'reward-notices';
  region.setAttribute('role', 'status');
  region.setAttribute('aria-relevant', 'additions');
  const timers = new Set<number>();
  let lastId = 0;

  function receive(events: readonly SimEvent[]) {
    for (const event of events) {
      if (event.type !== 'EliteSlotsGained' && event.type !== 'TowerPowerGained') continue;
      if (event.id <= lastId) continue;
      lastId = event.id;
      const power = event.type === 'TowerPowerGained';
      if (power) progress?.gainPower(event.towerType, event.amount);
      const [tone, path] = power ? symbols[event.towerType] : slotIcon;
      const item = document.createElement('div');
      item.className = 'reward-notice';
      item.style.setProperty('--tone', tone);
      item.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path}"/></svg><strong></strong><span></span>`;
      item.querySelector('strong')!.textContent = power
        ? getTowerName(event.towerType) + ' +' + (event.amount ?? 1) + '%'
        : '+' + event.amount + ' suất cấp 4';
      item.querySelector('span')!.textContent = power
        ? !progress ? 'Sát thương trong trận thử' : progress.saved ? 'Sát thương vĩnh viễn' : 'Không lưu được trên trình duyệt này.'
        : 'Giới hạn trong trận · ' + event.limit;
      region.append(item);
      const timer = window.setTimeout(() => {
        item.remove();
        timers.delete(timer);
      }, 4200);
      timers.add(timer);
    }
  }

  return { region, receive, dispose() {
    for (const timer of timers) window.clearTimeout(timer);
    timers.clear();
    region.remove();
  } };
}
