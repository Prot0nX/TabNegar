import { formatDigits, toLatinDigits } from '../core/numerals';
import type { NumeralSystem } from '../core/types';

export interface InstantCalcResult {
  kind: 'math' | 'unit';
  expression: string;
  rawValue: string;
  displayValue: string;
  unitLabel?: string;
}

type UnitFamily = 'length' | 'weight' | 'temp' | 'data';

interface UnitDef {
  family: UnitFamily;
  label: string;
  toBase: (v: number) => number;
  fromBase: (v: number) => number;
}

const UNITS: Record<string, UnitDef> = {
  // Length (base: meter)
  m: { family: 'length', label: 'متر', toBase: (v) => v, fromBase: (v) => v },
  متر: { family: 'length', label: 'متر', toBase: (v) => v, fromBase: (v) => v },
  km: { family: 'length', label: 'کیلومتر', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
  کیلومتر: { family: 'length', label: 'کیلومتر', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
  cm: { family: 'length', label: 'سانتی‌متر', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
  سانتی: { family: 'length', label: 'سانتی‌متر', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
  سانتیمتر: { family: 'length', label: 'سانتی‌متر', toBase: (v) => v / 100, fromBase: (v) => v * 100 },
  mi: { family: 'length', label: 'مایل', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
  mile: { family: 'length', label: 'مایل', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
  مایل: { family: 'length', label: 'مایل', toBase: (v) => v * 1609.344, fromBase: (v) => v / 1609.344 },
  in: { family: 'length', label: 'اینچ', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
  inch: { family: 'length', label: 'اینچ', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
  اینچ: { family: 'length', label: 'اینچ', toBase: (v) => v * 0.0254, fromBase: (v) => v / 0.0254 },
  ft: { family: 'length', label: 'فوت', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
  فوت: { family: 'length', label: 'فوت', toBase: (v) => v * 0.3048, fromBase: (v) => v / 0.3048 },
  // Weight (base: gram)
  g: { family: 'weight', label: 'گرم', toBase: (v) => v, fromBase: (v) => v },
  گرم: { family: 'weight', label: 'گرم', toBase: (v) => v, fromBase: (v) => v },
  kg: { family: 'weight', label: 'کیلوگرم', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
  کیلو: { family: 'weight', label: 'کیلوگرم', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
  کیلوگرم: { family: 'weight', label: 'کیلوگرم', toBase: (v) => v * 1000, fromBase: (v) => v / 1000 },
  lb: { family: 'weight', label: 'پوند', toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237 },
  lbs: { family: 'weight', label: 'پوند', toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237 },
  پوند: { family: 'weight', label: 'پوند', toBase: (v) => v * 453.59237, fromBase: (v) => v / 453.59237 },
  oz: { family: 'weight', label: 'اونس', toBase: (v) => v * 28.349523, fromBase: (v) => v / 28.349523 },
  اونس: { family: 'weight', label: 'اونس', toBase: (v) => v * 28.349523, fromBase: (v) => v / 28.349523 },
  // Temperature (base: Celsius)
  c: { family: 'temp', label: '°C', toBase: (v) => v, fromBase: (v) => v },
  سانتیگراد: { family: 'temp', label: '°C', toBase: (v) => v, fromBase: (v) => v },
  f: { family: 'temp', label: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
  فارنهایت: { family: 'temp', label: '°F', toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
  // Data (base: MB)
  kb: { family: 'data', label: 'KB', toBase: (v) => v / 1024, fromBase: (v) => v * 1024 },
  mb: { family: 'data', label: 'MB', toBase: (v) => v, fromBase: (v) => v },
  مگ: { family: 'data', label: 'MB', toBase: (v) => v, fromBase: (v) => v },
  مگابایت: { family: 'data', label: 'MB', toBase: (v) => v, fromBase: (v) => v },
  gb: { family: 'data', label: 'GB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
  گیگ: { family: 'data', label: 'GB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
  گیگابایت: { family: 'data', label: 'GB', toBase: (v) => v * 1024, fromBase: (v) => v / 1024 },
  tb: { family: 'data', label: 'TB', toBase: (v) => v * 1024 * 1024, fromBase: (v) => v / (1024 * 1024) },
};

function formatCleanNumber(n: number, maxDecimals = 4): { raw: string; grouped: string } {
  const rounded = Math.round(n * 10 ** maxDecimals) / 10 ** maxDecimals;
  const fixed = Object.is(rounded, -0) ? 0 : rounded;
  const raw = String(fixed);
  const [intPart, fracPart] = raw.split('.');
  const groupedInt = (intPart ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const grouped = fracPart !== undefined ? `${groupedInt}.${fracPart}` : groupedInt;
  return { raw, grouped };
}

function tryUnitConversion(normalized: string, numerals: NumeralSystem): InstantCalcResult | null {
  const re = /^(-?\d+(?:\.\d+)?)\s*([^\s\d]+)\s+(?:to|in|به)\s+([^\s\d]+)$/i;
  const m = re.exec(normalized);
  if (!m) return null;
  const val = Number(m[1]);
  const fromKey = m[2]!.toLowerCase().replace(/\u200c/g, '');
  const toKey = m[3]!.toLowerCase().replace(/\u200c/g, '');
  const fromDef = UNITS[fromKey];
  const toDef = UNITS[toKey];
  if (!Number.isFinite(val) || !fromDef || !toDef || fromDef.family !== toDef.family || fromDef === toDef) {
    return null;
  }
  const converted = toDef.fromBase(fromDef.toBase(val));
  if (!Number.isFinite(converted)) return null;
  const { raw, grouped } = formatCleanNumber(converted, 2);
  return {
    kind: 'unit',
    expression: `${formatDigits(m[1]!, numerals)} ${fromDef.label} ← ${toDef.label}`,
    rawValue: raw,
    displayValue: `${formatDigits(grouped, numerals)} ${toDef.label}`,
    unitLabel: toDef.label,
  };
}

// Safe recursive-descent arithmetic parser (zero eval)
type Token =
  | { type: 'num'; value: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' };

function tokenizeMath(expr: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i]!;
    if (ch === ' ') {
      i++;
      continue;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let start = i;
      let dots = 0;
      while (i < expr.length && ((expr[i]! >= '0' && expr[i]! <= '9') || expr[i] === '.')) {
        if (expr[i] === '.') dots++;
        if (dots > 1) return null;
        i++;
      }
      const num = Number(expr.slice(start, i));
      if (!Number.isFinite(num)) return null;
      tokens.push({ type: 'num', value: num });
      continue;
    }
    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '%') {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    return null;
  }
  return tokens;
}

function parseMath(tokens: Token[]): number | null {
  let pos = 0;

  function peek(): Token | undefined {
    return tokens[pos];
  }

  function consume(): Token | undefined {
    return tokens[pos++];
  }

  function parseExpression(): number | null {
    const first = parseTerm();
    if (first === null) return null;
    let left: number = first;
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        consume();
        const right = parseTerm();
        if (right === null) return null;
        // Handle natural trailing percentage like "200 + 10%"
        const nextTok = peek();
        if (nextTok?.type === 'op' && nextTok.value === '%') {
          consume();
          const delta: number = (left * right) / 100;
          left = tok.value === '+' ? left + delta : left - delta;
        } else {
          left = tok.value === '+' ? left + right : left - right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parseTerm(): number | null {
    let left = parsePower();
    if (left === null) return null;
    while (true) {
      const tok = peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        consume();
        const right = parsePower();
        if (right === null) return null;
        if (tok.value === '/') {
          if (right === 0) return null;
          left = left / right;
        } else {
          left = left * right;
        }
      } else {
        break;
      }
    }
    return left;
  }

  function parsePower(): number | null {
    const base = parseUnary();
    if (base === null) return null;
    const tok = peek();
    if (tok?.type === 'op' && tok.value === '^') {
      consume();
      const exp = parsePower();
      if (exp === null || Math.abs(exp) > 1000) return null;
      const val = base ** exp;
      if (!Number.isFinite(val)) return null;
      return val;
    }
    return base;
  }

  function parseUnary(): number | null {
    const tok = peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      consume();
      const inner = parseUnary();
      if (inner === null) return null;
      return tok.value === '-' ? -inner : inner;
    }
    return parsePrimary();
  }

  function parsePrimary(): number | null {
    const tok = consume();
    if (!tok) return null;
    if (tok.type === 'num') {
      const next = peek();
      if (next?.type === 'op' && next.value === '%') {
        // Leave trailing % for parseExpression when immediately preceded by + or - (e.g. "200 + 10%")
        const prevTok = pos >= 2 ? tokens[pos - 2] : undefined;
        const prevIsAddSub = prevTok?.type === 'op' && (prevTok.value === '+' || prevTok.value === '-');
        if (!prevIsAddSub) {
          consume();
          return tok.value / 100;
        }
      }
      return tok.value;
    }
    if (tok.type === 'lparen') {
      const inner = parseExpression();
      if (inner === null) return null;
      if (consume()?.type !== 'rparen') return null;
      return inner;
    }
    return null;
  }

  const result = parseExpression();
  if (result === null || pos !== tokens.length || !Number.isFinite(result)) {
    return null;
  }
  return result;
}

export function evaluateInstantQuery(
  rawQuery: string,
  numerals: NumeralSystem
): InstantCalcResult | null {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 3 || trimmed.length > 80) return null;

  const latin = toLatinDigits(trimmed)
    .replace(/[،,](?=\d{3}\b)/g, '')
    .replace(/[×✕]/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, ' ');

  // 1. Try unit conversion first
  const unitRes = tryUnitConversion(latin, numerals);
  if (unitRes) return unitRes;

  // 2. Natural "15% of 200" or "15% از 200"
  const pctOf = /^(\d+(?:\.\d+)?)\s*%\s*(?:of|از)\s*(-?\d+(?:\.\d+)?)$/i.exec(latin);
  if (pctOf) {
    const val = (Number(pctOf[1]) / 100) * Number(pctOf[2]);
    if (Number.isFinite(val)) {
      const { raw, grouped } = formatCleanNumber(val, 4);
      return {
        kind: 'math',
        expression: trimmed,
        rawValue: raw,
        displayValue: formatDigits(grouped, numerals),
      };
    }
  }

  // 3. Require at least one operator so bare numbers like "1405" stay regular search
  if (!/[+\-*/^%]/.test(latin)) return null;

  const tokens = tokenizeMath(latin);
  if (!tokens || tokens.length < 2) return null;
  if (!tokens.some((t) => t.type === 'op')) return null;

  const val = parseMath(tokens);
  if (val === null) return null;

  const { raw, grouped } = formatCleanNumber(val, 4);
  return {
    kind: 'math',
    expression: trimmed,
    rawValue: raw,
    displayValue: formatDigits(grouped, numerals),
  };
}
