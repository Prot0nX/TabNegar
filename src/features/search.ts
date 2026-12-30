import {
  getFaviconUrl,
  navigateToUrl,
  searchWeb,
  type FlatBookmark,
} from '../core/chrome';
import { clear, el, monogramFor } from '../core/dom';
import { icon } from '../core/icons';
import { looksLikeUrl, sanitizeUrl } from '../core/sanitize';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { QuickAccessItem } from '../core/types';
import { evaluateInstantQuery } from './calculator';

export interface SearchMatch {
  id: string;
  title: string;
  url: string;
  subtitle: string;
  source: 'quickAccess' | 'bookmark';
}

function normalizeText(value: string): string {
  return value
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .replace(/\u200c/g, ' ')
    .toLowerCase()
    .trim();
}

function canonicalUrl(url: string): string {
  return url.replace(/\/+$/, '').toLowerCase();
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function filterLocalMatches(
  query: string,
  quickAccess: QuickAccessItem[],
  bookmarks: FlatBookmark[],
  limit = 6
): SearchMatch[] {
  const needle = normalizeText(query);
  if (!needle) return [];

  const matches: SearchMatch[] = [];
  const seen = new Set<string>();

  for (const item of quickAccess) {
    if (matches.length >= limit) break;
    const hay = normalizeText(`${item.title} ${hostOf(item.url)} ${item.url}`);
    if (hay.includes(needle)) {
      const key = canonicalUrl(item.url);
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          id: `qa-${item.id}`,
          title: item.title,
          url: item.url,
          subtitle: hostOf(item.url),
          source: 'quickAccess',
        });
      }
    }
  }

  for (const bm of bookmarks) {
    if (matches.length >= limit) break;
    const hay = normalizeText(`${bm.title} ${hostOf(bm.url)} ${bm.folderPath} ${bm.url}`);
    if (hay.includes(needle)) {
      const key = canonicalUrl(bm.url);
      if (!seen.has(key)) {
        seen.add(key);
        matches.push({
          id: `bm-${bm.id}`,
          title: bm.title,
          url: bm.url,
          subtitle: bm.folderPath || hostOf(bm.url),
          source: 'bookmark',
        });
      }
    }
  }

  return matches;
}

export function resolveDefaultSearchActiveIndex(hasCalc: boolean): number {
  return hasCalc ? 0 : -1;
}

interface DropdownEntry {
  id: string;
  title: string;
  subtitle: string;
  subtitleLtr?: boolean;
  tag: string;
  kind: 'calc' | 'quickAccess' | 'bookmark' | 'url' | 'web';
  url?: string;
  query?: string;
  copyText?: string;
}

export function mountSearch(
  container: HTMLElement,
  store: Store,
  getBookmarks: () => FlatBookmark[]
): { focus(): void; clearOrClose(): boolean } {
  const wrap = el('div', { className: 'search-wrap' });
  const shell = el('div', { className: 'search-shell' });
  const listId = 'tabnegar-search-results';

  const input = el('input', {
    className: 'search-input',
    type: 'search',
    placeholder: 'جستجو در وب، بوکمارک و ماشین‌حساب…',
    attrs: {
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': listId,
      'aria-label': 'جستجوی یکپارچه',
      autocomplete: 'off',
      spellcheck: 'false',
    },
  });

  const clearBtn = el(
    'button',
    {
      className: 'search-clear',
      type: 'button',
      hidden: true,
      attrs: { 'aria-label': 'پاک کردن جستجو' },
      on: {
        click: () => {
          input.value = '';
          closeDropdown();
          updateAffordances();
          input.focus();
        },
      },
    },
    icon('x', 15)
  );

  const kbdHint = el('kbd', { className: 'kbd-hint', text: '/' });

  const dropdown = el('div', {
    id: listId,
    className: 'search-dropdown',
    role: 'listbox',
    hidden: true,
  });

  shell.append(
    el('span', { className: 'search-icon' }, icon('search', 18)),
    input,
    clearBtn,
    kbdHint
  );
  wrap.append(shell, dropdown);
  container.appendChild(wrap);

  let entries: DropdownEntry[] = [];
  let activeIndex = -1;

  function updateAffordances(): void {
    const hasText = input.value.length > 0;
    clearBtn.hidden = !hasText;
    kbdHint.hidden = hasText;
  }

  function closeDropdown(): void {
    entries = [];
    activeIndex = -1;
    dropdown.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    clear(dropdown);
  }

  function executeEntry(entry: DropdownEntry, newTab: boolean): void {
    closeDropdown();
    if (entry.kind === 'calc' && entry.copyText) {
      void navigator.clipboard
        .writeText(entry.copyText)
        .then(() => showToast(`نتیجه (${entry.title}) کپی شد`))
        .catch(() => showToast('کپی نتیجه ممکن نشد', 'error'));
      return;
    }
    if (entry.kind === 'web' && entry.query) {
      searchWeb(entry.query, newTab);
    } else if (entry.url) {
      navigateToUrl(entry.url, newTab);
    }
  }

  function buildIconNode(entry: DropdownEntry): HTMLElement {
    const box = el('span', { className: 'search-option-icon' });
    if (entry.kind === 'calc') {
      box.appendChild(icon('calculator', 15));
      box.style.background = 'var(--accent-soft)';
      box.style.color = 'var(--accent)';
      return box;
    }
    if (entry.kind === 'web') {
      box.appendChild(icon('search', 14));
      return box;
    }
    if (entry.kind === 'url') {
      box.appendChild(icon('globe', 14));
      return box;
    }
    const fav = entry.url ? getFaviconUrl(entry.url, 32) : null;
    if (fav) {
      const img = el('img', { attrs: { src: fav, alt: '' } });
      img.addEventListener('error', () => {
        const mono = monogramFor(entry.title, entry.url ?? '');
        box.replaceChildren(document.createTextNode(mono.letter));
      });
      box.appendChild(img);
    } else {
      const mono = monogramFor(entry.title, entry.url ?? '');
      box.style.background = mono.bg;
      box.style.color = mono.fg;
      box.style.fontWeight = '600';
      box.style.fontSize = '0.75rem';
      box.textContent = mono.letter;
    }
    return box;
  }

  function renderDropdown(): void {
    const q = input.value.trim();
    if (!q) {
      closeDropdown();
      return;
    }

    const { quickAccess, settings } = store.getState();
    const local = filterLocalMatches(q, quickAccess, getBookmarks(), 6);
    const calc = evaluateInstantQuery(q, settings.numerals);

    entries = [];

    if (calc) {
      entries.push({
        id: 'opt-instant-calc',
        title: calc.displayValue,
        subtitle: calc.expression,
        subtitleLtr: calc.kind === 'math',
        tag: calc.kind === 'unit' ? 'تبدیل · کپی (Enter)' : 'محاسبه · کپی (Enter)',
        kind: 'calc',
        copyText: calc.rawValue,
      });
    }

    entries.push(
      ...local.map((m) => ({
        id: `opt-${m.id}`,
        title: m.title,
        subtitle: m.subtitle,
        subtitleLtr: m.source === 'quickAccess' || /^[a-z0-9.-]+$/i.test(m.subtitle),
        tag: m.source === 'quickAccess' ? 'دسترسی سریع' : 'بوکمارک',
        kind: m.source,
        url: m.url,
      }))
    );

    const urlTarget = looksLikeUrl(q) ? sanitizeUrl(q) : null;
    if (urlTarget) {
      entries.push({
        id: 'opt-direct-url',
        title: `باز کردن نشانی ${q}`,
        subtitle: urlTarget,
        subtitleLtr: true,
        tag: 'نشانی مستقیم',
        kind: 'url',
        url: urlTarget,
      });
    }

    entries.push({
      id: 'opt-web-search',
      title: `جستجو در وب برای «${q}»`,
      subtitle: 'موتور جستجوی پیش‌فرض مرورگر',
      subtitleLtr: false,
      tag: 'وب',
      kind: 'web',
      query: q,
    });

    if (activeIndex < 0) {
      activeIndex = resolveDefaultSearchActiveIndex(Boolean(calc));
    }
    if (activeIndex >= entries.length) activeIndex = -1;

    clear(dropdown);
    entries.forEach((entry, idx) => {
      const btn = el(
        'button',
        {
          id: entry.id,
          className: entry.kind === 'calc' ? 'search-option is-calc-option' : 'search-option',
          type: 'button',
          role: 'option',
          tabIndex: -1,
          attrs: { 'aria-selected': idx === activeIndex ? 'true' : 'false' },
          on: {
            mousedown: (ev) => {
              if (ev.button !== 0 && ev.button !== 1) return;
              ev.preventDefault();
              executeEntry(entry, ev.button === 1 || ev.ctrlKey || ev.metaKey);
            },
          },
        },
        buildIconNode(entry),
        el(
          'span',
          { className: 'search-option-body' },
          el('span', {
            className: 'search-option-title',
            dir: entry.kind === 'calc' ? 'auto' : undefined,
            text: entry.title,
          }),
          el('span', {
            className: entry.subtitleLtr ? 'search-option-sub is-ltr' : 'search-option-sub',
            dir: entry.subtitleLtr ? 'ltr' : 'auto',
            text: entry.subtitle,
          })
        ),
        el('span', { className: 'search-option-tag', text: entry.tag })
      );
      dropdown.appendChild(btn);
    });

    dropdown.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    const active = activeIndex >= 0 ? entries[activeIndex] : undefined;
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function updateActiveHighlight(): void {
    const children = dropdown.querySelectorAll<HTMLButtonElement>('.search-option');
    children.forEach((node, idx) => {
      node.setAttribute('aria-selected', idx === activeIndex ? 'true' : 'false');
    });
    const active = activeIndex >= 0 ? entries[activeIndex] : undefined;
    if (active) {
      input.setAttribute('aria-activedescendant', active.id);
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  input.addEventListener('input', () => {
    activeIndex = -1;
    updateAffordances();
    renderDropdown();
  });

  input.addEventListener('focus', () => {
    if (input.value.trim()) renderDropdown();
  });

  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' && entries.length > 0) {
      ev.preventDefault();
      activeIndex = (activeIndex + 1) % entries.length;
      updateActiveHighlight();
      return;
    }
    if (ev.key === 'ArrowUp' && entries.length > 0) {
      ev.preventDefault();
      activeIndex = activeIndex <= 0 ? entries.length - 1 : activeIndex - 1;
      updateActiveHighlight();
      return;
    }
    if (ev.key === 'Enter') {
      const q = input.value.trim();
      if (!q) return;
      ev.preventDefault();
      const newTab = ev.ctrlKey || ev.metaKey || ev.shiftKey;
      const chosen = activeIndex >= 0 ? entries[activeIndex] : undefined;
      if (chosen) {
        executeEntry(chosen, newTab);
        return;
      }
      const direct = looksLikeUrl(q) ? sanitizeUrl(q) : null;
      if (direct) {
        navigateToUrl(direct, newTab);
      } else {
        searchWeb(q, newTab);
      }
      return;
    }
    if (ev.key === 'Escape') {
      if (!dropdown.hidden) {
        ev.preventDefault();
        closeDropdown();
      } else if (input.value) {
        ev.preventDefault();
        input.value = '';
        updateAffordances();
      } else {
        input.blur();
      }
    }
  });

  document.addEventListener('click', (ev) => {
    if (!wrap.contains(ev.target as Node)) {
      closeDropdown();
    }
  });

  function syncVisibility(): void {
    wrap.hidden = !store.getState().settings.visibility.search;
  }

  store.subscribe((_, changed) => {
    if (changed === 'settings' || changed === 'all') syncVisibility();
  });
  syncVisibility();

  return {
    focus() {
      if (wrap.hidden) return;
      input.focus();
      input.select();
      if (input.value.trim()) renderDropdown();
    },
    clearOrClose() {
      if (!dropdown.hidden) {
        closeDropdown();
        return true;
      }
      if (document.activeElement === input) {
        if (input.value) {
          input.value = '';
          updateAffordances();
        }
        input.blur();
        return true;
      }
      return false;
    },
  };
}
