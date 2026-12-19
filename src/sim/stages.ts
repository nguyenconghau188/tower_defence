export const stages=[1,2,3,4,5,6,7,8] as const;
export type Stage=typeof stages[number];

// Each map has its own pacing. The convoy has three equal legs.
const counts = [24,26,28,30,30,29,28,30] as const;
export function campaignWaveCount(stage:Stage){ return counts[stage-1]; }

// One-based wave numbers retired from the original balance settings.
const retired: Partial<Record<Stage,readonly number[]>> = {
  5:[9,19], 6:[17,22,26,29,32], 7:[16,19,21,23,26,29,32,34],
  8:[20,22,25,27,29,31,33,36],
};
export function migrateWave(stage:Stage, wave:number) {
  const skipped = retired[stage] ?? [];
  return skipped.includes(wave) ? null : wave - skipped.filter(n=>n<wave).length;
}
