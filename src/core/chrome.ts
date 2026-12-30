import { sanitizeUrl } from './sanitize';

export interface BookmarkNode {
  id: string;
  title: string;
  url?: string;
  children?: BookmarkNode[];
}

export interface FlatBookmark {
  id: string;
  title: string;
  url: string;
  folderPath: string;
}

export function isExtensionEnv(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    'chrome' in globalThis &&
    typeof (globalThis as { chrome?: typeof chrome }).chrome?.runtime?.id === 'string'
  );
}

const DEV_MOCK_BOOKMARKS: BookmarkNode[] = [
  {
    id: 'root',
    title: '',
    children: [
      {
        id: 'bar',
        title: 'نوار بوکمارک',
        children: [
          {
            id: 'f-dev',
            title: 'توسعه و کدنویسی',
            children: [
              { id: 'b1', title: 'مستندات وب MDN', url: 'https://developer.mozilla.org/' },
              { id: 'b2', title: 'مخازن گیت‌هاب', url: 'https://github.com/' },
              { id: 'b3', title: 'مستندات TypeScript', url: 'https://www.typescriptlang.org/docs/' },
              { id: 'b4', title: 'راهنمای Vite', url: 'https://vite.dev/guide/' },
            ],
          },
          {
            id: 'f-daily',
            title: 'روزمره و مطالعه',
            children: [
              { id: 'b5', title: 'دانشنامه ویکی‌پدیا فارسی', url: 'https://fa.wikipedia.org/' },
              { id: 'b6', title: 'تایم آی‌آر — تقویم ایران', url: 'https://www.time.ir/' },
              { id: 'b7', title: 'مترجم گوگل', url: 'https://translate.google.com/' },
            ],
          },
          { id: 'b8', title: 'دیجی‌کالا', url: 'https://www.digikala.com/' },
          { id: 'b9', title: 'یوتیوب', url: 'https://www.youtube.com/' },
        ],
      },
      {
        id: 'other',
        title: 'سایر بوکمارک‌ها',
        children: [
          { id: 'b10', title: 'نقشه گوگل', url: 'https://maps.google.com/' },
          { id: 'b11', title: 'هواشناسی Open-Meteo', url: 'https://open-meteo.com/' },
        ],
      },
    ],
  },
];

function convertChromeTree(nodes: chrome.bookmarks.BookmarkTreeNode[]): BookmarkNode[] {
  const out: BookmarkNode[] = [];
  for (const node of nodes) {
    if (node.url) {
      const clean = sanitizeUrl(node.url);
      if (clean) {
        out.push({ id: node.id, title: node.title || clean, url: clean });
      }
    } else if (node.children) {
      out.push({
        id: node.id,
        title: node.title,
        children: convertChromeTree(node.children),
      });
    }
  }
  return out;
}

export async function getBookmarksTree(): Promise<BookmarkNode[]> {
  if (isExtensionEnv() && chrome.bookmarks?.getTree) {
    try {
      const tree = await chrome.bookmarks.getTree();
      return convertChromeTree(tree);
    } catch {
      return [];
    }
  }
  return structuredClone(DEV_MOCK_BOOKMARKS);
}

export function flattenBookmarks(nodes: BookmarkNode[]): FlatBookmark[] {
  const result: FlatBookmark[] = [];

  function walk(list: BookmarkNode[], path: string[]): void {
    for (const node of list) {
      if (node.url) {
        result.push({
          id: node.id,
          title: node.title || node.url,
          url: node.url,
          folderPath: path.join(' / '),
        });
      } else if (node.children) {
        const nextPath = node.title ? [...path, node.title] : path;
        walk(node.children, nextPath);
      }
    }
  }

  walk(nodes, []);
  return result;
}

export function searchWeb(query: string, newTab = false): void {
  const trimmed = query.trim();
  if (!trimmed) return;

  if (isExtensionEnv() && chrome.search?.query) {
    chrome.search.query({
      text: trimmed,
      disposition: newTab ? 'NEW_TAB' : 'CURRENT_TAB',
    });
    return;
  }

  const target = `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
  if (newTab) {
    window.open(target, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = target;
  }
}

export function navigateToUrl(url: string, newTab = false): void {
  const clean = sanitizeUrl(url);
  if (!clean) return;
  if (newTab) {
    window.open(clean, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = clean;
  }
}

export function getFaviconUrl(pageUrl: string, size = 64): string | null {
  if (!isExtensionEnv()) return null;
  try {
    const base = chrome.runtime.getURL('/_favicon/');
    const url = new URL(base);
    url.searchParams.set('pageUrl', pageUrl);
    url.searchParams.set('size', String(size));
    return url.toString();
  } catch {
    return null;
  }
}
