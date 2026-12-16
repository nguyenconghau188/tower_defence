import {expect,it} from 'vitest';
import {blastShift} from './nuclearBurst';

it('keeps shake deterministic, bounded and disabled for reduced motion',()=>{
  expect(blastShift(-1,50,false)).toBe('');
  expect(blastShift(0,50,false)).toMatch(/^13px /);
  expect(blastShift(4.2,50,false)).toBe(blastShift(4.2,50,false));
  expect(blastShift(4.2,50,false)).not.toBe(blastShift(5,50,false));
  expect(blastShift(23,50,false)).toBe('');
  expect(blastShift(0,50,true)).toBe('');
});
