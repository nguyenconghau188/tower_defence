export const SIM_DT = 1 / 30;
export interface ClockFrame { readonly steps: number; readonly alpha: number }
export interface FixedClock {
  advance(elapsedSeconds: number): ClockFrame;
  setPaused(paused: boolean): void;
  setSpeed(speed: 1 | 2): void;
  discardBacklog(): void;
  reset(): void;
}

export function createClock(): FixedClock {
  let accumulator = 0, paused = false, speed: 1 | 2 = 1;
  return {
    advance(elapsedSeconds) {
      if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
        throw new Error('elapsedSeconds: expected finite nonnegative number');
      }
      if (paused) return Object.freeze({ steps: 0, alpha: Math.min(accumulator / SIM_DT, 1 - Number.EPSILON) });
      accumulator += Math.min(elapsedSeconds, 0.25) * speed;
      // Tolerance prevents losing a boundary tick to accumulated floating-point rounding.
      const whole = Math.floor(accumulator / SIM_DT + 1e-12);
      accumulator = Math.max(0, accumulator - whole * SIM_DT);
      return Object.freeze({ steps: Math.min(8, whole), alpha: Math.min(accumulator / SIM_DT, 1 - Number.EPSILON) });
    },
    setPaused(value) {
      paused = value;
    },
    setSpeed(value) {
      if (value !== 1 && value !== 2) throw new Error('speed: expected 1 or 2');
      speed = value;
    },
    discardBacklog() {
      // Discards whole-tick backlog if any, preserving the sub-tick interpolation remainder.
      accumulator = accumulator >= SIM_DT ? accumulator % SIM_DT : accumulator;
    },
    reset() { accumulator = 0; paused = false; speed = 1; },
  };
}
