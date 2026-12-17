export const stages=[1,2,3,4,5,6,7,8] as const;
export type Stage=typeof stages[number];

export function campaignWaveCount(stage:number){
  return Math.min(40,24+2*(stage-1));
}
