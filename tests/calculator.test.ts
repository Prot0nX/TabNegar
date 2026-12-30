import { describe, expect, it } from 'vitest';
import { evaluateInstantQuery } from '../src/features/calculator';

describe('Spotlight instant calculator and unit converter', () => {
  it('evaluates arithmetic expressions with precedence, parentheses, exponents, and Persian digits', () => {
    expect(evaluateInstantQuery('2 + 3 * 4', 'en')?.rawValue).toBe('14');
    expect(evaluateInstantQuery('(1400 + 350) / 5', 'en')?.rawValue).toBe('350');
    expect(evaluateInstantQuery('2^10', 'en')?.rawValue).toBe('1024');
    expect(evaluateInstantQuery('۲۵۰,۰۰۰ * ۱.۰۹', 'fa')?.displayValue).toBe('۲۷۲,۵۰۰');
    expect(evaluateInstantQuery('۴۵۰۰۰ ÷ ۱۲', 'fa')?.rawValue).toBe('3750');
  });

  it('supports natural percentage expressions', () => {
    expect(evaluateInstantQuery('200 + 10%', 'en')?.rawValue).toBe('220');
    expect(evaluateInstantQuery('500 - 20%', 'en')?.rawValue).toBe('400');
    expect(evaluateInstantQuery('15% of 200', 'en')?.rawValue).toBe('30');
  });

  it('converts common units in English and Persian', () => {
    const kmToMi = evaluateInstantQuery('10 km to mi', 'en');
    expect(kmToMi?.kind).toBe('unit');
    expect(kmToMi?.rawValue).toBe('6.21');

    const cToF = evaluateInstantQuery('100 c to f', 'en');
    expect(cToF?.rawValue).toBe('212');

    const faTemp = evaluateInstantQuery('۲۵ سانتیگراد به فارنهایت', 'fa');
    expect(faTemp?.rawValue).toBe('77');

    const gbToMb = evaluateInstantQuery('2 gb to mb', 'en');
    expect(gbToMb?.rawValue).toBe('2048');
  });

  it('ignores single bare numbers, normal search text, division by zero, and overflow', () => {
    expect(evaluateInstantQuery('1405', 'fa')).toBeNull();
    expect(evaluateInstantQuery('تقویم ۱۴۰۵', 'fa')).toBeNull();
    expect(evaluateInstantQuery('github.com', 'en')).toBeNull();
    expect(evaluateInstantQuery('10 / 0', 'en')).toBeNull();
    expect(evaluateInstantQuery('10^9999', 'en')).toBeNull();
  });
});
