import { expect, it } from 'vitest';
import { cues, synthesize } from './sounds';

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

