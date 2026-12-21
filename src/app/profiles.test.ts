// @vitest-environment happy-dom
import {afterEach,it,expect,vi} from 'vitest';
import {profiles,profileSave,stages} from './profiles';
import {showProfiles} from '../ui/profiles';

afterEach(()=>{
  localStorage.clear();
  document.body.replaceChildren();
  vi.useRealTimers();
});

it('keeps old unlocks, stars, points and ranks separate after switching profiles',()=>{
  localStorage.setItem('tower-defence.unlocked.2','1');
  const legacy=profileSave('legacy');
  legacy.progress.claimLocalBonus();
  legacy.progress.upgrade('tank');
  const store=profiles(localStorage);
  expect(store.selected?.id).toBe('legacy');
  const a=store.create(' Luna ')!;
  expect(store.create('luna')).toBeUndefined();
  const b=store.create('Mars')!;
  const save=profileSave(a.id);
  expect(save.cleared.size).toBe(0);
  save.progress.win(1,10,10);
  save.clear(1);
  save.progress.upgrade('pulse');
  store.select(a);
  const loaded=profileSave(profiles(localStorage).selected!.id);
  expect(loaded.progress.best(1)).toBe(3);
  expect(loaded.progress.rank('pulse')).toBe(1);
  expect(loaded.progress.points).toBe(2);
  expect(profileSave(b.id).cleared.size).toBe(0);
  expect(profileSave(b.id).progress.points).toBe(0);
  expect(profileSave(b.id).progress.rank('pulse')).toBe(0);
  expect(profileSave('legacy').progress.points).toBe(9);
  expect(profileSave('legacy').cleared.has(1)).toBe(true);
});

it('waits for Play and two seconds before launching the chosen commander',async()=>{
  vi.useFakeTimers();
  document.body.innerHTML='<div id="app"></div>';
  const launch=vi.fn(()=>()=>{});
  const load=vi.fn(async()=>({launch}));
  showProfiles(load,vi.fn());
  const input=document.querySelector('input')!;
  input.value='Orion';
  const radar=document.querySelector<HTMLButtonElement>('.scope button')!;
  expect(radar.getAttribute('aria-pressed')).toBe('true');
  radar.click();
  expect(radar.getAttribute('aria-pressed')).toBe('false');
  radar.click();
  expect(radar.getAttribute('aria-pressed')).toBe('true');
  const guide=document.querySelector<HTMLButtonElement>('.profile-guide')!;
  guide.click();
  const dialog=document.querySelector<HTMLDialogElement>('.armory')!;
  expect(dialog.open).toBe(true);
  expect(dialog.querySelectorAll('nav button')).toHaveLength(8);
  expect(dialog.querySelectorAll('.armory-levels button')).toHaveLength(4);
  dialog.querySelector<HTMLButtonElement>('header button')!.click();
  expect(input.value).toBe('Orion');
  expect(load).not.toHaveBeenCalled();
  document.querySelector('form')!.requestSubmit();
  expect(load).not.toHaveBeenCalled();
  document.querySelector<HTMLButtonElement>('.enter')!.click();
  await vi.advanceTimersByTimeAsync(1000);
  expect(document.querySelector('progress')!.value).toBeGreaterThan(40);
  await vi.advanceTimersByTimeAsync(990);
  expect(launch).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(50);
  expect(launch).toHaveBeenCalledWith(expect.objectContaining({name:'Orion'}),undefined);
  expect(document.querySelector('main')).toBeNull();
});

it('keeps five-stage saves and records the greenhouse separately per profile',()=>{
  localStorage.setItem('tower-defence.upgrades.v1',JSON.stringify({best:{5:2},points:7}));
  const save=profileSave('legacy');
  expect(save.cleared.has(5)).toBe(true);
  expect(save.progress.best(6)).toBe(0);
  save.clear(6);
  save.progress.win(6,20,20);
  const restored=profileSave('legacy');
  expect(restored.cleared.has(6)).toBe(true);
  expect(restored.progress.best(5)).toBe(2);
  expect(restored.progress.best(6)).toBe(3);
  expect(restored.progress.points).toBe(10);
  expect(profileSave('other').cleared.has(6)).toBe(false);
});

it('unlocks the relay from a saved greenhouse victory and keeps its stars separate',()=>{
  localStorage.setItem('tower-defence.cleared.6','1');
  const save=profileSave('legacy');
  expect(save.cleared.has(6)).toBe(true);
  expect(save.progress.best(7)).toBe(0);
  save.clear(7);
  save.progress.win(7,16,20);
  expect(profileSave('legacy').progress.best(7)).toBe(2);
  expect(profileSave('other').cleared.has(7)).toBe(false);
});

it('restores Selene saves and records Shackleton separately for each commander',()=>{
  localStorage.setItem('tower-defence.upgrades.v1',JSON.stringify({best:{7:2},points:8}));
  const save=profileSave('legacy');
  expect(save.cleared.has(7)).toBe(true);
  expect(save.progress.best(8)).toBe(0);
  save.clear(8);
  expect(profileSave('legacy').cleared.has(8)).toBe(true);
  save.progress.win(8,20,20);
  const restored=profileSave('legacy');
  expect(restored.progress.best(7)).toBe(2);
  expect(restored.progress.best(8)).toBe(3);
  expect(restored.progress.points).toBe(11);
  for(const stage of stages.slice(8)){
    expect(restored.available(stage)).toBe(true);
    expect(profileSave('other').available(stage)).toBe(false);
    restored.clear(stage);
    restored.progress.win(stage,20,20);
    expect(profileSave('legacy').progress.best(stage)).toBe(3);
  }
  expect(restored.progress.points).toBe(32);
  expect(profileSave('other').cleared.has(8)).toBe(false);
});

it('opens test maps for one commander without changing campaign results',()=>{
  const save=profileSave('pilot');
  save.clear(1);
  save.progress.win(1,10,10);
  save.progress.upgrade('tank');
  save.setTestMaps(true);
  const loaded=profileSave('pilot');
  expect(stages.every(loaded.available)).toBe(true);
  expect(profileSave('legacy').available(8)).toBe(false);
  expect(profileSave('other').available(8)).toBe(false);
  expect([...loaded.cleared]).toEqual([1]);
  expect(loaded.progress.points).toBe(2);
  expect(loaded.progress.rank('tank')).toBe(1);
  expect(loaded.progress.best(8)).toBe(0);
  loaded.setTestMaps(false);
  expect(profileSave('pilot').available(2)).toBe(true);
  expect(profileSave('pilot').available(3)).toBe(false);
});

it('saves tower drops immediately and keeps legacy and other profiles separate', () => {
  localStorage.setItem('tower-defence.upgrades.v1', JSON.stringify({points: 9, ranks: {laser: 2}}));
  const progress = profileSave('first').progress;
  progress.gainPower('laser');
  expect(profileSave('first').progress.damagePercent('laser')).toBe(1);
  expect(profileSave('second').progress.damagePercent('laser')).toBe(0);
  const legacy = profileSave('legacy').progress;
  expect(legacy.damagePercent('laser')).toBe(10);
  expect(legacy.points).toBe(9);
});
