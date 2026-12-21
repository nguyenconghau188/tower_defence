import {campaignWaveCount} from './stages';

// All distances use the same rounded road as the monsters and vehicle meshes.
export const convoy = {
  entries:[0,20,40], spacing:1.4, start:15, travelTicks:510,
};
// Split the 27 waves into three legs of nine so each new den stays behind the rear rover.
const wavesPerLeg=Math.ceil(campaignWaveCount(5)/convoy.entries.length);
export function convoyLeg(wave:number){
  return Math.max(0,Math.min(convoy.entries.length-1,Math.floor((wave-1)/wavesPerLeg)));
}
export function rearDistance(length:number,total:number,wave:number,ticks:number,duration=convoy.travelTicks){
  const progress=Math.max(0,wave-1+Math.min(1,ticks/duration))/total;
  return convoy.start+(length-2*convoy.spacing-convoy.start)*progress;
}
