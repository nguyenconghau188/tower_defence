import { describe, expect, it } from 'vitest';
import { createClock, SIM_DT } from './clock';

describe('fixed 30Hz clock', () => {
  it('accumulates fractional steps and runs exactly 30/60 ticks per second at 1x/2x', () => {
    expect(SIM_DT).toBe(1 / 30);
    for (const speed of [1, 2] as const) {
      const clock = createClock();
      clock.setSpeed(speed);
      let steps = 0;
      for (let i = 0; i < 120; i++) steps += clock.advance(1 / 120).steps;
      expect(steps).toBe(30 * speed);
      expect(clock.advance(0).alpha).toBeCloseTo(0);
    }
  });
  it('reports interpolation fraction and preserves remainder across pause and resume', () => {
    const clock = createClock();
    expect(clock.advance(SIM_DT / 2)).toEqual({ steps: 0, alpha: 0.5 });
    clock.setPaused(true);
    expect(clock.advance(5)).toEqual({ steps: 0, alpha: 0.5 });
    clock.setPaused(false);
    expect(clock.advance(SIM_DT / 2)).toEqual({ steps: 1, alpha: 0 });
    clock.setPaused(false); // Idempotent setter does not erase a running frame's remainder.
    expect(clock.advance(SIM_DT / 2)).toEqual({ steps: 0, alpha: 0.5 });
  });
  it('clamps elapsed to .25s, caps at eight steps, discards whole backlog but keeps remainder', () => {
    const clock = createClock();
    expect(clock.advance(100)).toEqual({ steps: 7, alpha: expect.closeTo(0.5) });
    clock.reset();
    clock.setSpeed(2);
    clock.advance(SIM_DT / 4);
    expect(clock.advance(100)).toEqual({ steps: 8, alpha: expect.closeTo(0.5) });
    expect(clock.advance(0)).toEqual({ steps: 0, alpha: expect.closeTo(0.5) });
  });
  it('discard keeps remainder and pause/speed while reset restores defaults', () => {
    const clock = createClock();
    clock.setSpeed(2);
    clock.advance(SIM_DT / 4);
    clock.discardBacklog();
    expect(clock.advance(SIM_DT)).toEqual({ steps: 2, alpha: expect.closeTo(0.5) });
    clock.setPaused(true);
    clock.discardBacklog();
    expect(clock.advance(SIM_DT)).toEqual({ steps: 0, alpha: expect.closeTo(0.5) });
    clock.reset();
    expect(clock.advance(SIM_DT)).toEqual({ steps: 1, alpha: 0 });
  });
  it('rejects bad elapsed/speed without corrupting the accumulator', () => {
    const clock = createClock();
    clock.advance(SIM_DT / 2);
    for (const elapsed of [NaN, Infinity, -1]) expect(() => clock.advance(elapsed)).toThrow('elapsedSeconds');
    expect(() => clock.setSpeed(3 as 1)).toThrow('speed');
    expect(clock.advance(SIM_DT / 2)).toEqual({ steps: 1, alpha: 0 });
  });
});
