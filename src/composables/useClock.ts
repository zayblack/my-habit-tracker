import { readonly, ref } from 'vue';
import { getDayStartHour } from '../utils/dates';

const nowRef = ref(Date.now());

/** Reactive clock value for templates and computeds. Auto-updated by the app clock. */
export const clockNow = readonly(nowRef);

/**
 * Returns the real current time while tracking the shared clock, so Vue computeds that call
 * this re-evaluate when the clock ticks (midnight rollover, gate expiry, cooldowns...).
 * Because it still reads `Date.now()`, tests that fake timers can call `refreshClock()`
 * after `vi.setSystemTime()` (or simply nudge a reactive dependency) to get fresh time.
 */
export function currentTime(): number {
  // Touch the ref so Vue records the clock as a dependency of the running effect.
  void nowRef.value;
  return Date.now();
}

/** Forces reactive clock consumers to re-evaluate. Useful after time travel in tests. */
export function refreshClock(): void {
  nowRef.value = Date.now();
}

/**
 * Starts the shared clock. Call once from the app shell; returns a stop function.
 * Ticks periodically, when the tab regains focus/visibility, and at local midnight so
 * daily/weekly quests and gates roll over while the app stays open.
 */
export function startClock(): () => void {
  let midnightTimer: ReturnType<typeof setTimeout> | undefined;

  const tick = () => {
    nowRef.value = Date.now();
  };

  const scheduleMidnight = () => {
    if (midnightTimer !== undefined) clearTimeout(midnightTimer);
    const now = new Date();
    // Fire shortly after the configured day rollover hour (defaults to local midnight)
    const nextRollover = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      getDayStartHour(),
      0,
      0,
      50,
    );
    if (nextRollover.getTime() <= now.getTime()) {
      nextRollover.setDate(nextRollover.getDate() + 1);
    }
    midnightTimer = setTimeout(() => {
      tick();
      scheduleMidnight();
    }, Math.max(1_000, nextRollover.getTime() - now.getTime()));
  };

  const onVisibilityChange = () => {
    if (!document.hidden) tick();
  };

  tick();
  const interval = window.setInterval(tick, 30_000);
  scheduleMidnight();
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('focus', tick);

  return () => {
    window.clearInterval(interval);
    if (midnightTimer !== undefined) clearTimeout(midnightTimer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('focus', tick);
  };
}
