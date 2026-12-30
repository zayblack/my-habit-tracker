import { ref } from 'vue';
import { getDayStartHour, setDayStartHour } from '../utils/dates';
import { refreshClock } from './useClock';

const DAY_CUTOFF_STORAGE_KEY = 'sl-habits-day-start-hour';
export const MAX_DAY_START_HOUR = 23;

const dayStartHour = ref(0);

function clampHour(hour: number): number {
  if (!Number.isFinite(hour)) return 0;
  return Math.max(0, Math.min(MAX_DAY_START_HOUR, Math.floor(hour)));
}

/** Reads the saved day rollover hour from localStorage (device-local preference). */
export function loadDayStartHourPreference(): number {
  try {
    if (typeof localStorage === 'undefined') return 0;
    const raw = localStorage.getItem(DAY_CUTOFF_STORAGE_KEY);
    if (raw === null) return 0;
    return clampHour(Number(raw));
  } catch {
    return 0;
  }
}

/** Applies the saved day rollover hour to the date utilities. Call once before mounting. */
export function initDayCutoff(): void {
  const hour = loadDayStartHourPreference();
  dayStartHour.value = hour;
  setDayStartHour(hour);
}

export function useDayCutoff() {
  function setDayCutoff(hour: number): void {
    const safe = clampHour(hour);
    dayStartHour.value = safe;
    setDayStartHour(safe);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DAY_CUTOFF_STORAGE_KEY, String(safe));
      }
    } catch {
      // Storage may be unavailable; the in-memory value still applies for this session
    }
    // Re-evaluate quest/gate/report computeds that depend on "today"
    refreshClock();
  }

  return {
    dayStartHour,
    setDayCutoff,
    getDayStartHour,
  };
}
