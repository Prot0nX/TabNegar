import {
  flattenBookmarks,
  getBookmarksTree,
  getFaviconUrl,
  isExtensionEnv,
  type BookmarkNode,
  type FlatBookmark,
} from '../core/chrome';
import {
  applyInstantMode,
  clear,
  clearInstantAfterFrame,
  el,
  enableDialogBackdropFallback,
  monogramFor,
  triggerPointerStagger,
} from '../core/dom';
import { icon } from '../core/icons';
import type { Store } from '../core/store';

export interface BookmarksController {
  open(instant?: boolean): void;
  close(instant?: boolean): void;
  toggle(instant?: boolean): void;
  isOpen(): boolean;
  getFlatBookmarks(): FlatBookmark[];
}

function normalizeUrlKey(url: string): string {
  return url.replace(/\/+$/, '').toLowerCase();
}

function normalizeSearch(value: string): string {
  return value
    .replace(/\u064a/g, '\u06cc')
    .replace(/\u0643/g, '\u06a9')
    .toLowerCase()
    .trim();
}

export function mountBookmarksDrawer(
  dialog: HTMLDialogElement,
  triggerBtn: HTMLButtonElement,
  store: Store,
  onPin: (title: string, url: string) => boolean
): BookmarksController {
  enableDialogBackdropFallback(dialog);

  let tree: BookmarkNode[] = [];
  let flat: FlatBookmark[] = [];
  let query = '';
  let justPinnedUrl: string | null = null;
  const expandedFolders = new Set<string>();
  let initializedExpanded = false;

  const searchInput = el('input', {
    className: 'field-input',
    type: 'search',
    placeholder: 'جستجو در بوکمارک‌ها…',
    attrs: { 'aria-label': 'جستجو در بوکمارک‌ها', autocomplete: 'off' },
    on: {
      input: () => {
        query = searchInput.value;
        renderList();
      },
    },
  });

  const listContainer = el('div', { className: 'bm-list' });

  const closeBtn = el(
    'button',
    {
      className: 'btn-icon',
      type: 'button',
      attrs: { 'aria-label': 'بستن بوکمارک‌ها' },
      on: {
        click: () => close(false),
      },
    },
    icon('x', 18)
  );

  dialog.append(
    el(
      'div',
      { className: 'drawer-header' },
      el('h2', { className: 'drawer-title', text: 'بوکمارک‌ها' }),
      closeBtn
    ),
    el('div', { className: 'drawer-body' }, searchInput, listContainer)
  );

  function pinnedSet(): Set<string> {
    return new Set(store.getState().quickAccess.map((q) => normalizeUrlKey(q.url)));
  }

  function buildBookmarkIcon(title: string, url: string): HTMLElement {
    const box = el('span', { className: 'search-option-icon' });
    const fav = getFaviconUrl(url, 32);
    if (fav) {
      const img = el('img', { attrs: { src: fav, alt: '', loading: 'lazy' } });
      img.addEventListener('error', () => {
        const m = monogramFor(title, url);
        box.style.background = m.bg;
        box.style.color = m.fg;
        box.style.fontWeight = '600';
        box.style.fontSize = '0.72rem';
        box.replaceChildren(document.createTextNode(m.letter));
      });
      box.appendChild(img);
    } else {
      const m = monogramFor(title, url);
      box.style.background = m.bg;
      box.style.color = m.fg;
      box.style.fontWeight = '600';
      box.style.fontSize = '0.72rem';
      box.textContent = m.letter;
    }
    return box;
  }

  function renderBookmarkRow(
    title: string,
    url: string,
    pinned: Set<string>,
    folderPath?: string
  ): HTMLElement {
    const normKey = normalizeUrlKey(url);
    const isPinned = pinned.has(normKey);
    const iconSvg = icon(isPinned ? 'check' : 'pin', 15);
    if (justPinnedUrl === normKey && isPinned) {
      iconSvg.classList.add('is-icon-morph');
    }

    const pinBtn = el(
      'button',
      {
        className: isPinned ? 'btn-icon bm-pin-btn is-pinned' : 'btn-icon bm-pin-btn',
        type: 'button',
        title: isPinned ? 'پین‌شده در دسترسی سریع' : 'پین به دسترسی سریع',
        attrs: {
          'aria-label': isPinned
            ? `${title} در دسترسی سریع پین شده است`
            : `پین کردن ${title} به دسترسی سریع`,
        },
        on: {
          click: () => {
            justPinnedUrl = normKey;
            onPin(title, url);
          },
        },
      },
      iconSvg
    );

    return el(
      'div',
      { className: 'bm-row' },
      el(
        'a',
        {
          className: 'bm-link',
          href: url,
          title: `${title} — ${url}`,
        },
        buildBookmarkIcon(title, url),
        el(
          'span',
          { className: 'bm-link-text' },
          el('span', { className: 'bm-title', text: title }),
          folderPath ? el('span', { className: 'bm-path', text: folderPath }) : null
        )
      ),
      pinBtn
    );
  }

  function renderFolderNodes(nodes: BookmarkNode[], pinned: Set<string>, target: HTMLElement): void {
    for (const node of nodes) {
      if (node.url) {
        target.appendChild(renderBookmarkRow(node.title, node.url, pinned));
      } else if (node.children) {
        // Skip empty unnamed root wrappers transparently
        if (!node.title) {
          renderFolderNodes(node.children, pinned, target);
          continue;
        }
        if (node.children.length === 0) continue;

        const isOpen = expandedFolders.has(node.id);
        const folderBtn = el(
          'button',
          {
            className: 'bm-folder-btn',
            type: 'button',
            dataset: { folderId: node.id },
            attrs: { 'aria-expanded': isOpen ? 'true' : 'false' },
            on: {
              click: () => {
                if (expandedFolders.has(node.id)) {
                  expandedFolders.delete(node.id);
                } else {
                  expandedFolders.add(node.id);
                }
                renderList(node.id);
              },
            },
          },
          icon(isOpen ? 'chevron-down' : 'chevron-left', 15),
          icon('folder', 15),
          el('span', { text: node.title })
        );

        target.appendChild(folderBtn);

        if (isOpen) {
          const childrenBox = el('div', { className: 'bm-folder-children' });
          renderFolderNodes(node.children, pinned, childrenBox);
          target.appendChild(childrenBox);
        }
      }
    }
  }

  function renderList(focusFolderId?: string): void {
    clear(listContainer);
    const pinned = pinnedSet();
    const needle = normalizeSearch(query);

    if (needle) {
      const matched = flat.filter((b) =>
        normalizeSearch(`${b.title} ${b.url} ${b.folderPath}`).includes(needle)
      );
      if (matched.length === 0) {
        listContainer.appendChild(
          el(
            'div',
            { className: 'empty-state' },
            icon('search', 22),
            el('div', { text: 'بوکمارکی با این عبارت پیدا نشد.' })
          )
        );
        return;
      }
      for (const bm of matched.slice(0, 60)) {
        listContainer.appendChild(renderBookmarkRow(bm.title, bm.url, pinned, bm.folderPath));
      }
      return;
    }

    if (flat.length === 0) {
      listContainer.appendChild(
        el(
          'div',
          { className: 'empty-state' },
          icon('bookmark', 22),
          el('div', { text: 'هنوز بوکمارکی در مرورگر ذخیره نشده است.' })
        )
      );
      return;
    }

    renderFolderNodes(tree, pinned, listContainer);
    justPinnedUrl = null;
    if (focusFolderId) {
      listContainer.querySelector<HTMLElement>(`[data-folder-id="${CSS.escape(focusFolderId)}"]`)?.focus();
    }
  }

  async function refreshTree(): Promise<void> {
    tree = await getBookmarksTree();
    flat = flattenBookmarks(tree);

    if (!initializedExpanded) {
      initializedExpanded = true;
      const rootChildren = tree[0]?.children ?? tree;
      const firstFolder = rootChildren.find((n) => !n.url && n.children && n.children.length > 0);
      if (firstFolder) {
        expandedFolders.add(firstFolder.id);
      }
    }

    if (dialog.open) {
      renderList();
    }
  }

  function open(instant = false): void {
    applyInstantMode(dialog, instant);
    if (!dialog.open) {
      dialog.showModal();
      triggerBtn.setAttribute('aria-expanded', 'true');
      renderList();
      triggerPointerStagger(dialog, instant);
      clearInstantAfterFrame(dialog);
      searchInput.focus();
    }
  }

  function close(instant = false): void {
    if (!dialog.open) return;
    applyInstantMode(dialog, instant);
    dialog.close();
  }

  function toggle(instant = false): void {
    if (dialog.open) close(instant);
    else open(instant);
  }

  dialog.addEventListener('close', () => {
    triggerBtn.setAttribute('aria-expanded', 'false');
  });

  triggerBtn.addEventListener('click', () => toggle(false));
  store.subscribe((_, changed) => {
    if (dialog.open && (changed === 'quickAccess' || changed === 'all')) renderList();
  });

  void refreshTree();

  if (isExtensionEnv() && chrome.bookmarks) {
    const onChanged = () => void refreshTree();
    chrome.bookmarks.onCreated?.addListener(onChanged);
    chrome.bookmarks.onRemoved?.addListener(onChanged);
    chrome.bookmarks.onChanged?.addListener(onChanged);
    chrome.bookmarks.onMoved?.addListener(onChanged);
  }

  return {
    open,
    close,
    toggle,
    isOpen: () => dialog.open,
    getFlatBookmarks: () => flat,
  };
}
