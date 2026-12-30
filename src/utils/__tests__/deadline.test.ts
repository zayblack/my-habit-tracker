import { describe, expect, it } from 'vitest';
import {
  DEADLINE_SOON_MS,
  formatDeadlineDateTime,
  getDeadlineInfo,
  parseDeadlineInput,
  toDeadlineInputValue,
} from '../deadline';

const BASE = new Date(2026, 5, 15, 12, 0, 0).getTime();
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('deadline helpers', () => {
  it('ignores missing or invalid deadline values', () => {
    expect(getDeadlineInfo(null, BASE)).toBeNull();
    expect(getDeadlineInfo(undefined, BASE)).toBeNull();
    expect(getDeadlineInfo(Number.NaN, BASE)).toBeNull();
    expect(getDeadlineInfo(Number.POSITIVE_INFINITY, BASE)).toBeNull();
  });

  it('formats normal, soon and overdue countdowns', () => {
    expect(getDeadlineInfo(BASE + 3 * DAY + 4 * HOUR, BASE)).toEqual({
      state: 'normal',
      label: '3d 4h left',
      msRemaining: 3 * DAY + 4 * HOUR,
    });

    expect(getDeadlineInfo(BASE + 2 * HOUR + 30 * MINUTE, BASE)).toEqual({
      state: 'soon',
      label: '2h 30m left',
      msRemaining: 2 * HOUR + 30 * MINUTE,
    });
    expect(getDeadlineInfo(BASE + DEADLINE_SOON_MS, BASE)?.state).toBe('soon');
    expect(getDeadlineInfo(BASE + DEADLINE_SOON_MS + 1, BASE)?.state).toBe('normal');

    expect(getDeadlineInfo(BASE + 30_000, BASE)).toMatchObject({
      state: 'soon',
      label: '<1m left',
    });

    expect(getDeadlineInfo(BASE, BASE)).toMatchObject({
      state: 'overdue',
      label: 'Overdue',
      msRemaining: 0,
    });
    expect(getDeadlineInfo(BASE - 30_000, BASE)).toMatchObject({
      state: 'overdue',
      label: 'Overdue',
    });
    expect(getDeadlineInfo(BASE - HOUR, BASE)).toMatchObject({
      state: 'overdue',
      label: 'Overdue by 1h 0m',
      msRemaining: -HOUR,
    });
    expect(getDeadlineInfo(BASE - 2 * DAY - 3 * HOUR, BASE)).toMatchObject({
      state: 'overdue',
      label: 'Overdue by 2d 3h',
    });
  });

  it('round-trips local datetime input values', () => {
    const deadline = new Date(2026, 5, 15, 18, 30, 0, 0).getTime();
    expect(toDeadlineInputValue(deadline)).toBe('2026-06-15T18:30');
    expect(parseDeadlineInput('2026-06-15T18:30')).toBe(deadline);
    expect(toDeadlineInputValue(null)).toBe('');
    expect(toDeadlineInputValue(Number.NaN)).toBe('');
  });

  it('rejects invalid datetime input values', () => {
    expect(parseDeadlineInput('')).toBeNull();
    expect(parseDeadlineInput('tomorrow')).toBeNull();
    expect(parseDeadlineInput('2026-06-15')).toBeNull();
    expect(parseDeadlineInput('2026-02-30T10:00')).toBeNull();
    expect(parseDeadlineInput('2026-06-15T25:00')).toBeNull();
    expect(parseDeadlineInput('2026-13-01T10:00')).toBeNull();
  });

  it('formats a human-readable deadline date and time', () => {
    const formatted = formatDeadlineDateTime(new Date(2026, 5, 15, 18, 30).getTime());
    expect(formatted).toContain('Jun');
    expect(formatted).toContain('15');
    expect(formatted).toContain('6:30');
  });
});
