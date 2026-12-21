import { migrateSchedule, migrateWave, type Stage } from '../sim/stages';
import { fields, validateBalance, type Balance } from '../data/balance';

interface Settings { [key: string]: Settings | number }
export interface BalanceDocument {
  schemaVersion: 3;
  profileId: string;
  settings: Settings;
}
const branches = new Set<string>();
for (const path of fields.keys()) {
  const parts = path.split('.');
  while (parts.length > 1) {
    parts.pop();
    branches.add(parts.join('.'));
  }
}
const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;

export function balanceDocument(profileId: string, values: Balance): BalanceDocument {
  validateBalance(values);
  const settings: Settings = {};
  for (const [path, value] of Object.entries(values)) {
    const parts = path.split('.');
    const key = parts.pop()!;
    let node = settings;
    for (const part of parts) node = (node[part] ??= {}) as Settings;
    node[key] = value;
  }
  return {schemaVersion: 3, profileId, settings};
}

export function readBalanceDocument(profileId: string, input: unknown): Balance {
  const invalid = 'Tệp cấu hình không hợp lệ.';
  if (!isObject(input) || (input.schemaVersion !== 1 && input.schemaVersion !== 2 && input.schemaVersion !== 3) || !isObject(input.settings) ||
      Object.keys(input).length !== 3 || typeof input.profileId !== 'string') throw new Error(invalid);
  if (input.profileId !== profileId) throw new Error('Tệp này thuộc hồ sơ khác.');
  const legacy = input.schemaVersion === 1;
  const previousSchedule = input.schemaVersion !== 3;
  const values: Balance = {};
  function collect(node: Record<string, unknown>, parent: string) {
    for (const [key, child] of Object.entries(node)) {
      let path = parent + key;
      const wave = previousSchedule && /^stages\.([5-9]|1[0-5])\.waves\.([1-9]\d*)$/.exec(path);
      if (wave) {
        const stage=Number(wave[1]) as Stage;
        const previous=legacy?migrateWave(stage,Number(wave[2])):Number(wave[2]);
        if(previous===null) continue;
        const next=migrateSchedule(stage,previous);
        if(next===null) continue;
        path=parent+next;
      }
      if (key.includes('.')) throw new Error(invalid);
      // Retire only the former lane weapon's fields, preserving all other profile overrides.
      if (/^towers\.railgun\.levels\.[1-4]\.(width|pierceLimit)$/.test(path) && typeof child==='number') continue;
      if (fields.has(path) && typeof child === 'number') values[path] = child;
      else if (branches.has(path) && isObject(child)) collect(child, path + '.');
      else throw new Error(invalid);
    }
  }
  collect(input.settings, '');
  validateBalance(values);
  return values;
}

// Keep the storage boundary profile-scoped. Progress and other profiles are never rewritten.
export function balanceStore(profileId: string, storage: () => Pick<Storage, 'getItem'|'setItem'> = () => localStorage) {
  const key = 'tower-defence.profile.' + profileId + '.balance.v1';
  return {
    read(): {values: Balance; invalid: boolean} {
      try {
        const raw = storage().getItem(key);
        return {values: raw === null ? {} : readBalanceDocument(profileId, JSON.parse(raw)), invalid: false};
      } catch { return {values: {}, invalid: true}; }
    },
    save(values: Balance) {
      const json = JSON.stringify(balanceDocument(profileId, values));
      storage().setItem(key, json);
    }
  };
}
