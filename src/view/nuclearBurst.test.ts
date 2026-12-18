import {expect,it} from 'vitest';
import {blastShift} from './nuclearBurst';

it('keeps shake deterministic and bounded',()=>{
  expect(blastShift(-1,50)).toBe('');
  expect(blastShift(0,50)).toMatch(/^13px /);
  expect(blastShift(4.2,50)).toBe(blastShift(4.2,50));
  expect(blastShift(4.2,50)).not.toBe(blastShift(5,50));
  expect(blastShift(23,50)).toBe('');
});
