import { describe, expect, it } from 'vitest';
import {
  buildGregorianMonthGrid,
  buildJalaliMonthGrid,
  getPersianWeekdayIndex,
  isJalaliLeapYear,
  isValidGregorianDate,
  isValidJalaliDate,
  jalaliMonthLength,
  toGregorian,
  toJalali,
} from '../src/calendar/jalali';
import {
  getIranEvents,
  isLunarYearCovered,
  isOfficialHoliday,
} from '../src/calendar/iran-events';

describe('jalali calendar conversion', () => {
  it('converts known dates accurately including leap year boundaries', () => {
    expect(toJalali(2026, 12, 30)).toEqual({ jy: 1405, jm: 10, jd: 9 });
    expect(toGregorian(1405, 10, 9)).toEqual({ gy: 2026, gm: 12, gd: 30 });

    // 1403 leap year (30 Esfand 1403 = 2025-03-20)
    expect(isJalaliLeapYear(1403)).toBe(true);
    expect(toJalali(2025, 3, 20)).toEqual({ jy: 1403, jm: 12, jd: 30 });
    expect(toGregorian(1403, 12, 30)).toEqual({ gy: 2025, gm: 3, gd: 20 });
    expect(toJalali(2025, 3, 21)).toEqual({ jy: 1404, jm: 1, jd: 1 });

    // 1404 & 1405 non-leap
    expect(isJalaliLeapYear(1404)).toBe(false);
    expect(isJalaliLeapYear(1405)).toBe(false);
    expect(toJalali(2026, 3, 20)).toEqual({ jy: 1404, jm: 12, jd: 29 });
    expect(toJalali(2026, 3, 21)).toEqual({ jy: 1405, jm: 1, jd: 1 });

    // 1408 leap year (30 Esfand 1408 = 2030-03-20)
    expect(isJalaliLeapYear(1408)).toBe(true);
    expect(toGregorian(1408, 12, 30)).toEqual({ gy: 2030, gm: 3, gd: 20 });
  });

  it('validates leap and non-leap Esfand 30 and Feb 29 dates (Review Focus #2)', () => {
    expect(jalaliMonthLength(1405, 12)).toBe(29);
    expect(jalaliMonthLength(1403, 12)).toBe(30);
    expect(isValidJalaliDate(1405, 12, 30)).toBe(false);
    expect(isValidJalaliDate(1403, 12, 30)).toBe(true);
    expect(isValidJalaliDate(1408, 12, 30)).toBe(true);
    expect(isValidJalaliDate(1405, 7, 31)).toBe(false);
    expect(isValidJalaliDate(1405, 6, 31)).toBe(true);
    expect(isValidGregorianDate(2026, 2, 29)).toBe(false);
    expect(isValidGregorianDate(2028, 2, 29)).toBe(true);
  });

  it('round-trips every day across 50 years (1995-2045) without drift', () => {
    const start = new Date(Date.UTC(1995, 0, 1));
    const end = new Date(Date.UTC(2045, 11, 31));
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const gy = d.getUTCFullYear();
      const gm = d.getUTCMonth() + 1;
      const gd = d.getUTCDate();
      const j = toJalali(gy, gm, gd);
      expect(isValidJalaliDate(j.jy, j.jm, j.jd)).toBe(true);
      expect(toGregorian(j.jy, j.jm, j.jd)).toEqual({ gy, gm, gd });
    }
  });

  it('computes Persian weekday index starting Saturday = 0 and builds 42-cell month grids', () => {
    // 2026-12-30 is Wednesday -> index 4 (0=Sat..6=Fri)
    expect(getPersianWeekdayIndex(new Date(2026, 11, 30))).toBe(4);
    // 2026-12-26 is Saturday -> index 0
    expect(getPersianWeekdayIndex(new Date(2026, 11, 26))).toBe(0);
    // 2027-01-01 is Friday -> index 6
    expect(getPersianWeekdayIndex(new Date(2027, 0, 1))).toBe(6);

    const jGrid = buildJalaliMonthGrid(1405, 10);
    expect(jGrid).toHaveLength(42);
    expect(jGrid[0]?.weekdayIndex).toBe(0); // Saturday start

    const gGrid = buildGregorianMonthGrid(2026, 12);
    expect(gGrid).toHaveLength(42);
    expect(gGrid[0]?.weekdayIndex).toBe(2); // Monday start (Persian index 2 = Monday)
  });
});

describe('iran official holidays and events', () => {
  it('reports verified lunar holidays across 1404, 1405, and 1406', () => {
    expect(isLunarYearCovered(1404)).toBe(true);
    expect(isLunarYearCovered(1405)).toBe(true);
    expect(isLunarYearCovered(1406)).toBe(true);
    expect(isLunarYearCovered(1407)).toBe(false);
    expect(isLunarYearCovered(1403)).toBe(false);

    // 1404 samples
    expect(getIranEvents(1404, 1, 11).some((e) => e.holiday && e.title.includes('فطر'))).toBe(true);
    expect(getIranEvents(1404, 4, 15).some((e) => e.holiday && e.title.includes('عاشورا'))).toBe(true);
    expect(getIranEvents(1404, 10, 13).some((e) => e.holiday && e.title.includes('امام علی'))).toBe(true);

    // 1405 samples
    expect(getIranEvents(1405, 3, 6).some((e) => e.holiday && e.title.includes('قربان'))).toBe(true);
    expect(getIranEvents(1405, 4, 4).some((e) => e.holiday && e.title.includes('عاشورا'))).toBe(true);
    expect(getIranEvents(1405, 10, 2).some((e) => e.holiday && e.title.includes('امام علی'))).toBe(true);
    expect(getIranEvents(1405, 10, 16).some((e) => e.holiday && e.title.includes('مبعث'))).toBe(true);
    expect(getIranEvents(1405, 12, 19).some((e) => e.holiday && e.title.includes('فطر'))).toBe(true);

    // 1406 samples
    expect(getIranEvents(1406, 1, 14).some((e) => e.holiday && e.title.includes('صادق'))).toBe(true);
    expect(getIranEvents(1406, 3, 25).some((e) => e.holiday && e.title.includes('عاشورا'))).toBe(true);
    expect(getIranEvents(1406, 9, 21).some((e) => e.holiday && e.title.includes('امام علی'))).toBe(true);
    expect(getIranEvents(1406, 12, 8).some((e) => e.holiday && e.title.includes('فطر'))).toBe(true);
  });

  it('keeps fixed solar holidays and Fridays active even outside lunar coverage years', () => {
    expect(getIranEvents(1409, 1, 1).some((e) => e.holiday && e.title.includes('نوروز'))).toBe(true);
    expect(getIranEvents(1409, 11, 22).some((e) => e.holiday)).toBe(true);
    expect(isOfficialHoliday(1409, 5, 10, 6)).toBe(true); // Friday
    expect(isOfficialHoliday(1409, 5, 10, 2)).toBe(false);
  });
});
