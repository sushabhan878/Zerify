import { chatTime, dayLabel, daysUntil, formatDate, formatShortDate, monthGrid, parseDate, timeAgo, toDateKey } from './dates';
import { compactNumber, fileSize, humanize, normalizeWebsite, plural, tidySystemText } from './text';

const now = new Date(2026, 0, 15, 9, 0);

describe('dates', () => {
  it('reads a bare date as that calendar day', () => {
    expect(toDateKey(parseDate('2026-01-15')!)).toBe('2026-01-15');
    expect(parseDate('nonsense')).toBeNull();
    expect(formatDate(null)).toBe('Not set');
    expect(formatShortDate('2026-01-05')).toBe('5 Jan');
  });

  it('counts whole calendar days', () => {
    expect(daysUntil('2026-01-15', now)).toBe(0);
    expect(daysUntil('2026-01-16', now)).toBe(1);
    expect(daysUntil('2026-01-14', now)).toBe(-1);
    expect(daysUntil(undefined, now)).toBeNull();
  });

  it('labels chats and activity', () => {
    expect(chatTime(new Date(2026, 0, 15, 8, 5).toISOString(), now)).toBe('8:05 AM');
    expect(chatTime(new Date(2026, 0, 14, 23, 0).toISOString(), now)).toBe('Yesterday');
    expect(dayLabel(now.toISOString(), now)).toBe('Today');
    expect(timeAgo(new Date(now.getTime() - 5 * 60_000), now.getTime())).toBe('5m ago');
  });

  it('always draws six weeks, so the calendar never changes height', () => {
    for (let month = 0; month < 12; month += 1) {
      const grid = monthGrid(new Date(2026, month, 1));
      expect(grid).toHaveLength(6);
      expect(grid.flat().filter(Boolean)).toHaveLength(new Date(2026, month + 1, 0).getDate());
    }
  });
});

describe('text', () => {
  it('shortens and words values', () => {
    expect([999, 48200, 1000000, null].map(compactNumber)).toEqual(['999', '48.2K', '1M', '0']);
    expect(humanize('UNDER_REVIEW')).toBe('Under review');
    expect([plural(1, 'creator'), plural(2, 'creator')]).toEqual(['1 creator', '2 creators']);
    expect(fileSize(1536 * 1024)).toBe('1.5 MB');
    expect(tidySystemText('Reel: submitted. for "Launch"')).toBe('Reel: submitted for "Launch"');
  });

  it('accepts only real web addresses', () => {
    expect(normalizeWebsite('zerify.in')).toBe('https://zerify.in');
    expect(normalizeWebsite('javascript:alert(1)')).toBeNull();
    expect(normalizeWebsite('https://user@evil.test')).toBeNull();
  });
});
