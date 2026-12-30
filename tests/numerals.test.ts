import { describe, expect, it } from 'vitest';
import { formatDigits, pad2, toLatinDigits } from '../src/core/numerals';

describe('numerals', () => {
  it('converts ASCII digits to Persian numerals when system is fa', () => {
    expect(formatDigits('19:24', 'fa')).toBe('۱۹:۲۴');
    expect(formatDigits(1405, 'fa')).toBe('۱۴۰۵');
    expect(formatDigits('09/10/1405', 'fa')).toBe('۰۹/۱۰/۱۴۰۵');
  });

  it('converts Persian and Arabic-Indic digits to Latin when system is en', () => {
    expect(formatDigits('۱۹:۲۴', 'en')).toBe('19:24');
    expect(formatDigits('١٤٠٥', 'en')).toBe('1405');
    expect(formatDigits(42, 'en')).toBe('42');
  });

  it('normalizes both Persian and Arabic-Indic numerals with toLatinDigits', () => {
    expect(toLatinDigits('۱۴۰۵/۱۰/۰۹')).toBe('1405/10/09');
    expect(toLatinDigits('٢٠٢٦-١٢-٣٠')).toBe('2026-12-30');
  });

  it('zero-pads single-digit numbers to two digits', () => {
    expect(pad2(0)).toBe('00');
    expect(pad2(5)).toBe('05');
    expect(pad2(12)).toBe('12');
  });
});
