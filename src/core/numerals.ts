import type { NumeralSystem } from './types';

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x06f0 && code <= 0x06f9) {
      return String(code - 0x06f0);
    }
    if (code >= 0x0660 && code <= 0x0669) {
      return String(code - 0x0660);
    }
    return ch;
  });
}

export function formatDigits(value: string | number, system: NumeralSystem): string {
  const latin = toLatinDigits(String(value));
  if (system === 'en') {
    return latin;
  }
  return latin.replace(/[0-9]/g, (d) => FA_DIGITS[d.charCodeAt(0) - 48] ?? d);
}

export function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}
