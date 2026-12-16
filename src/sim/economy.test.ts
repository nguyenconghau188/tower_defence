import { expect, it } from 'vitest';
import { applyLeak, awardBounty, spendMoney } from './economy';

it('applies exact integer economy transitions and clamps lethal leaks', () => {
  expect(spendMoney(100, 100)).toBe(0);
  expect(() => spendMoney(99, 100)).toThrow('insufficient funds');
  expect(awardBounty(100, 15)).toBe(115);
  expect(awardBounty(100, 0)).toBe(100);
  expect(applyLeak(10, 3)).toBe(7);
  expect(applyLeak(2, 3)).toBe(0);
});
