// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { balanceStore } from '../app/balance';
import { profiles, profileSave } from '../app/profiles';
import { showProfiles } from './profiles';
import { fields } from '../data/balance';

afterEach(()=>{
  vi.unstubAllGlobals();
  localStorage.clear();
  document.body.replaceChildren();
});

const find = <T extends HTMLElement = HTMLButtonElement>(selector:string) => document.querySelector<T>(selector)!;
const action = (name:string) => find('[data-action="'+name+'"]');
const tab = (name:string) => find('[data-section="'+name+'"]').click();
const edit = (path:string,value:string) => {
  const input = find<HTMLInputElement>('[name="'+path+'"]');
  input.value = value;
  input.dispatchEvent(new Event('input',{bubbles:true}));
};
const select = (name:string,value:string) => {
  const input = find<HTMLSelectElement>('.bal-editor [data-select="'+name+'"]');
  input.value = value;
  input.dispatchEvent(new Event('change',{bubbles:true}));
};
function setup() {
  const store = profiles(localStorage);
  const a = store.create('Luna')!, b = store.create('Mars')!;
  store.select(a);
  document.body.innerHTML = '<div id="app"></div>';
  showProfiles(vi.fn(),vi.fn());
  find('.balance-open').click();
  return {a,b};
}

it('saves only for the selected profile, keeps progress and stages reset or cancellation without writes', () => {
  const {a,b} = setup();
  profileSave(a.id).progress.win(1,20,20);
  expect(find('.bal-header strong').textContent).toBe('Luna');
  edit('rewards.slotChance','72.5');
  action('save').click();
  expect(balanceStore(a.id).read().values).toEqual({'rewards.slotChance':72.5});
  expect(balanceStore(b.id).read().values).toEqual({});
  find('.balance-open').click();
  const confirm = vi.fn(() => false);
  vi.stubGlobal('confirm',confirm);
  action('reset').click();
  expect(find<HTMLInputElement>('[name="rewards.slotChance"]').value).toBe('72.5');
  confirm.mockReturnValue(true);
  action('reset').click();
  expect(find<HTMLInputElement>('[name="rewards.slotChance"]').value).toBe('60');
  action('cancel').click();
  expect(balanceStore(a.id).read().values).toEqual({'rewards.slotChance':72.5});
  find('.balance-open').click();
  action('reset').click();
  action('save').click();
  expect(balanceStore(a.id).read().values).toEqual({});
  expect(profileSave(a.id).progress.points).toBe(3);
  find('.pilots button:last-child').click();
  find('.balance-open').click();
  expect(find('.bal-header strong').textContent).toBe('Mars');
  edit('rewards.powerChance','1.25');
  action('save').click();
  expect(balanceStore(b.id).read().values).toEqual({'rewards.powerChance':1.25});
  expect(balanceStore(a.id).read().values).toEqual({});
});

it('uses schema limits, shows live HP and armor, supports inherited growth, and returns to invalid fields across tabs', () => {
  setup();
  for (const name of ['rewards','stars','towers','enemies','bosses','growth']) {
    tab(name);
    for (const el of document.querySelectorAll<HTMLInputElement>('.bal-field input')) {
      const f = fields.get(el.name)!;
      expect(el.min).toBe(String(f.min));
      expect(el.max).toBe(String(f.max));
      expect(el.step).toBe(f.integer ? '1' : 'any');
    }
  }
  select('stage','8');
  select('wave','38');
  edit('growth.hp','37');
  expect(find<HTMLInputElement>('[name="stages.8.growth.hp"]').value).toBe('37');
  edit('stages.8.growth.hp','24');
  edit('growth.hp','28');
  expect(find<HTMLInputElement>('[name="stages.8.growth.hp"]').value).toBe('24');
  find('[data-clear="stages.8.growth.hp"]').click();
  expect(find<HTMLInputElement>('[name="stages.8.growth.hp"]').value).toBe('28');
  edit('stages.8.waves.38.hp','0');
  expect(action('save').disabled).toBe(true);
  expect(action('export').disabled).toBe(true);
  select('stage','1');
  tab('rewards');
  action('fix').click();
  expect(document.activeElement?.getAttribute('name')).toBe('stages.8.waves.38.hp');
  edit('stages.8.waves.38.hp','100');
  expect(action('save').disabled).toBe(false);
  tab('bosses');
  select('boss','queen');
  edit('bosses.queen.armor','50');
  expect(find('.bal-units').textContent).toContain('40 giáp');
  edit('bosses.queen.hp','1');
  edit('bosses.modifiers.finalArmor','25');
  expect(find('.bal-units').textContent).toContain('12.5 giáp');
  tab('enemies');
  select('enemy','swarm');
  edit('enemies.swarm.armor','73');
  expect(find('.bal-units').textContent).toContain('73 giáp');
  edit('enemies.swarm.maxHp','');
  expect(action('save').disabled).toBe(true);
  action('cancel').click();
});
