import { toIsoDate } from './dates.js';

describe('DATE formatting', () => {
  it('keeps the calendar date when PostgreSQL returns local midnight', () => {
    // A DATE of 2999-10-01 arrives as local midnight. Formatting via UTC would report 2999-09-30
    // in any timezone ahead of UTC, which is the defect this guards.
    const localMidnight = new Date(2999, 9, 1, 0, 0, 0);
    expect(toIsoDate(localMidnight)).toBe('2999-10-01');
  });

  it('passes through a string date unchanged', () => {
    expect(toIsoDate('2026-03-09')).toBe('2026-03-09');
    expect(toIsoDate('2026-03-09T00:00:00.000Z')).toBe('2026-03-09');
  });

  it('pads single digit months and days', () => {
    expect(toIsoDate(new Date(2026, 0, 5, 0, 0, 0))).toBe('2026-01-05');
  });
});
