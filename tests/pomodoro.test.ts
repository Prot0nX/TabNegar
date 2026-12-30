import { describe, expect, it } from 'vitest';
import {
  completePomodoroCycle,
  formatCountdown,
  getEffectiveRemainingMs,
  getPomodoroProgress,
} from '../src/features/pomodoro';
import { DEFAULT_POMODORO } from '../src/core/types';

describe('Pomodoro focus timer logic', () => {
  it('computes effective remaining milliseconds when running or paused', () => {
    const paused = { ...DEFAULT_POMODORO, running: false, remainingMs: 12 * 60 * 1000 };
    expect(getEffectiveRemainingMs(paused, 1_000_000)).toBe(12 * 60 * 1000);

    const running = { ...DEFAULT_POMODORO, running: true, endAt: 1_000_000 + 90_000 };
    expect(getEffectiveRemainingMs(running, 1_000_000)).toBe(90_000);
    expect(getEffectiveRemainingMs(running, 1_200_000)).toBe(0);
  });

  it('formats countdowns cleanly with Persian or Latin numerals', () => {
    expect(formatCountdown(25 * 60 * 1000, 'fa')).toBe('۲۵:۰۰');
    expect(formatCountdown(61_200, 'en')).toBe('01:02');
    expect(formatCountdown(0, 'fa')).toBe('۰۰:۰۰');
  });

  it('transitions smoothly between focus and break cycles and computes progress ratio', () => {
    const afterFocus = completePomodoroCycle({ ...DEFAULT_POMODORO, mode: 'focus', focusMinutes: 25, breakMinutes: 5 });
    expect(afterFocus.mode).toBe('break');
    expect(afterFocus.running).toBe(false);
    expect(afterFocus.remainingMs).toBe(5 * 60 * 1000);

    const afterBreak = completePomodoroCycle(afterFocus);
    expect(afterBreak.mode).toBe('focus');
    expect(afterBreak.remainingMs).toBe(25 * 60 * 1000);

    const halfDone = { ...DEFAULT_POMODORO, remainingMs: 12.5 * 60 * 1000 };
    expect(getPomodoroProgress(halfDone, 0)).toBeCloseTo(0.5, 2);
  });
});
