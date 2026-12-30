import { describe, expect, it } from 'vitest';
import { escapeCsvCell, toCsv } from '../csv';

describe('CSV escaping', () => {
  it('leaves plain cells untouched', () => {
    expect(escapeCsvCell('Morning Run')).toBe('Morning Run');
    expect(escapeCsvCell(25)).toBe('25');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });

  it('quotes cells containing commas, quotes or newlines', () => {
    expect(escapeCsvCell('Run, stretch, hydrate')).toBe('"Run, stretch, hydrate"');
    expect(escapeCsvCell('Say "hi"')).toBe('"Say ""hi"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
    expect(escapeCsvCell('Line 1\r\nLine 2')).toBe('"Line 1\r\nLine 2"');
  });

  it('neutralizes spreadsheet formula injection', () => {
    expect(escapeCsvCell('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(escapeCsvCell('+1+2')).toBe("'+1+2");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
    expect(escapeCsvCell('\tcmd')).toBe("'\tcmd");
    expect(escapeCsvCell('\rcmd')).toBe('"\'\rcmd"');
  });

  it('serializes rows with headers and escaped cells', () => {
    const csv = toCsv([
      ['Date', 'Habit', 'XP'],
      ['2026-06-15', '=HYPERLINK("http://evil")', 50],
      ['2026-06-16', 'Read, write', 25],
    ]);
    expect(csv.split('\n')).toEqual([
      'Date,Habit,XP',
      '2026-06-15,"\'=HYPERLINK(""http://evil"")",50',
      '2026-06-16,"Read, write",25',
    ]);
  });
});
