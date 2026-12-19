import { expect, it } from 'vitest';
import { cues, synthesize } from './sounds';

it('separates the two electrical snaps and varies their crackle without changing the laser',()=>{
  const rate=24000;
  const signatures=new Set<number>();
  for(let variant=0;variant<4;variant++){
    const pcm=synthesize('railgun',rate,variant);
    const energy=(from:number,to:number)=>pcm.slice(from*rate,to*rate).reduce((sum,v)=>sum+v*v,0);
    expect(energy(0,.06)).toBeGreaterThan(1);
    expect(energy(.08,.094)).toBe(0);
    expect(energy(.095,.2)).toBeGreaterThan(1);
    signatures.add(energy(0,.2));
  }
  expect(signatures.size).toBe(4);
  expect(synthesize('laser',rate,1)).toEqual(synthesize('laser',rate));
});

it('renders distinct audible, finite, tapered buffers for all effects',()=>{
  const signatures=new Set<string>();
  for(const cue of cues) {
    const pcm=synthesize(cue,24000);
    expect(pcm[0]).toBe(0);
    expect(Math.abs(pcm[pcm.length-1])).toBeLessThan(.001);
    expect(pcm.every(v=>Number.isFinite(v) && Math.abs(v)<=1)).toBe(true);
    const power=pcm.reduce((sum,v)=>sum+v*v,0)/pcm.length;
    expect(power).toBeGreaterThan(.0001);
    signatures.add(pcm.length+'-'+power);
  }
  expect(signatures.size).toBe(cues.length);
});

