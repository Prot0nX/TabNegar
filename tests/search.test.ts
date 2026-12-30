import { describe, expect, it } from 'vitest';
import { resolveTablistNextIndex } from '../src/core/dom';
import { getPersianGreeting } from '../src/features/clock';
import { filterLocalMatches, resolveDefaultSearchActiveIndex } from '../src/features/search';
import type { FlatBookmark } from '../src/core/chrome';
import type { QuickAccessItem } from '../src/core/types';

describe('persian time-of-day greeting', () => {
  it('returns proper Persian greeting by hour and appends trimmed userName', () => {
    expect(getPersianGreeting(7, '')).toBe('صبح بخیر');
    expect(getPersianGreeting(13, '')).toBe('ظهر بخیر');
    expect(getPersianGreeting(17, 'مهدی')).toBe('عصر بخیر، مهدی');
    expect(getPersianGreeting(22, '  سارا  ')).toBe('شب بخیر، سارا');
    expect(getPersianGreeting(2, '')).toBe('شب بخیر');
  });
});

describe('unified search local matching', () => {
  const quickAccess: QuickAccessItem[] = [
    { id: 'q1', title: 'گیت‌هاب', url: 'https://github.com/' },
    { id: 'q2', title: 'ویکی‌پدیا فارسی', url: 'https://fa.wikipedia.org/' },
  ];

  const bookmarks: FlatBookmark[] = [
    { id: 'b1', title: 'مخازن گیت‌هاب', url: 'https://github.com/', folderPath: 'توسعه' },
    { id: 'b2', title: 'مستندات TypeScript', url: 'https://www.typescriptlang.org/docs/', folderPath: 'توسعه' },
    { id: 'b3', title: 'كیبرد فارسی و ی عربی', url: 'https://example.ir/kb', folderPath: 'ابزار' },
  ];

  it('prioritizes quick access over bookmarks and deduplicates identical URLs', () => {
    const matches = filterLocalMatches('github', quickAccess, bookmarks);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.source).toBe('quickAccess');
    expect(matches[0]?.title).toBe('گیت‌هاب');
  });

  it('normalizes Arabic kaf/yeh variants when matching Persian queries', () => {
    const matches = filterLocalMatches('کیبرد', quickAccess, bookmarks);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.url).toBe('https://example.ir/kb');
  });

  it('returns empty array for empty or whitespace queries and respects result limit', () => {
    expect(filterLocalMatches('   ', quickAccess, bookmarks)).toEqual([]);
    const manyBookmarks: FlatBookmark[] = Array.from({ length: 12 }, (_, i) => ({
      id: `bm-${i}`,
      title: `تست شماره ${i}`,
      url: `https://site${i}.example.com/`,
      folderPath: 'تست',
    }));
    expect(filterLocalMatches('تست', [], manyBookmarks, 5)).toHaveLength(5);
  });

  it('auto-selects instant calculator row so Enter copies immediately', () => {
    expect(resolveDefaultSearchActiveIndex(true)).toBe(0);
    expect(resolveDefaultSearchActiveIndex(false)).toBe(-1);
  });

  it('resolves RTL and LTR tablist keyboard arrow navigation cleanly', () => {
    // RTL: ArrowLeft advances forward (0 -> 1 -> 2 -> 0), ArrowRight steps back
    expect(resolveTablistNextIndex(0, 3, 'ArrowLeft', true)).toBe(1);
    expect(resolveTablistNextIndex(2, 3, 'ArrowLeft', true)).toBe(0);
    expect(resolveTablistNextIndex(0, 3, 'ArrowRight', true)).toBe(2);
    expect(resolveTablistNextIndex(1, 3, 'Home', true)).toBe(0);
    expect(resolveTablistNextIndex(0, 3, 'End', true)).toBe(2);
    expect(resolveTablistNextIndex(1, 3, 'Enter', true)).toBeNull();
    // LTR flips horizontal arrows
    expect(resolveTablistNextIndex(0, 3, 'ArrowRight', false)).toBe(1);
    expect(resolveTablistNextIndex(0, 3, 'ArrowLeft', false)).toBe(2);
  });
});
