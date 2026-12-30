// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { useDayCutoff, loadDayStartHourPreference, initDayCutoff } from '../useDayCutoff';
import { getDayStartHour } from '../../utils/dates';

describe('useDayCutoff', () => {
  const { dayStartHour, setDayCutoff } = useDayCutoff();

  afterEach(() => {
    setDayCutoff(0);
    localStorage.clear();
  });

  it('clamps the rollover hour and persists it to localStorage', () => {
    setDayCutoff(25);
    expect(dayStartHour.value).toBe(23);
    expect(getDayStartHour()).toBe(23);
    expect(localStorage.getItem('sl-habits-day-start-hour')).toBe('23');

    setDayCutoff(-3);
    expect(dayStartHour.value).toBe(0);
    expect(getDayStartHour()).toBe(0);
    expect(localStorage.getItem('sl-habits-day-start-hour')).toBe('0');

    setDayCutoff(4.8);
    expect(dayStartHour.value).toBe(4);
    expect(localStorage.getItem('sl-habits-day-start-hour')).toBe('4');
  });

  it('initializes from a saved preference and falls back safely on bad values', () => {
    localStorage.setItem('sl-habits-day-start-hour', '5');
    expect(loadDayStartHourPreference()).toBe(5);
    initDayCutoff();
    expect(dayStartHour.value).toBe(5);
    expect(getDayStartHour()).toBe(5);

    localStorage.setItem('sl-habits-day-start-hour', 'not-a-number');
    expect(loadDayStartHourPreference()).toBe(0);
    localStorage.setItem('sl-habits-day-start-hour', '99');
    expect(loadDayStartHourPreference()).toBe(23);
  });
});
