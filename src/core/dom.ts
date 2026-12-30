export type DomChild = Node | string | number | false | null | undefined;

export interface ElAttrs {
  className?: string;
  id?: string;
  text?: string;
  type?: string;
  value?: string;
  placeholder?: string;
  href?: string;
  target?: string;
  rel?: string;
  title?: string;
  dir?: 'rtl' | 'ltr' | 'auto';
  role?: string;
  tabIndex?: number;
  disabled?: boolean;
  checked?: boolean;
  draggable?: boolean;
  hidden?: boolean;
  popover?: 'auto' | 'manual';
  closedby?: 'any' | 'closerequest' | 'none';
  attrs?: Record<string, string | number | boolean | null | undefined>;
  dataset?: Record<string, string | undefined>;
  on?: Partial<{
    [K in keyof HTMLElementEventMap]: (ev: HTMLElementEventMap[K]) => void;
  }>;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: ElAttrs,
  ...children: DomChild[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);

  if (options) {
    if (options.className) node.className = options.className;
    if (options.id) node.id = options.id;
    if (options.text !== undefined) node.textContent = options.text;
    if (options.title !== undefined) node.title = options.title;
    if (options.dir !== undefined) node.dir = options.dir;
    if (options.role !== undefined) node.setAttribute('role', options.role);
    if (options.tabIndex !== undefined) node.tabIndex = options.tabIndex;
    if (options.draggable !== undefined) node.draggable = options.draggable;
    if (options.hidden !== undefined) node.hidden = options.hidden;
    if (options.popover !== undefined) node.setAttribute('popover', options.popover);
    if (options.closedby !== undefined) node.setAttribute('closedby', options.closedby);

    if (options.type !== undefined) node.setAttribute('type', options.type);
    if (options.value !== undefined && 'value' in node) {
      (node as HTMLInputElement).value = options.value;
    }
    if (options.placeholder !== undefined) node.setAttribute('placeholder', options.placeholder);
    if (options.href !== undefined) node.setAttribute('href', options.href);
    if (options.target !== undefined) node.setAttribute('target', options.target);
    if (options.rel !== undefined) node.setAttribute('rel', options.rel);
    if (options.disabled !== undefined && 'disabled' in node) {
      (node as HTMLButtonElement).disabled = options.disabled;
    }
    if (options.checked !== undefined && 'checked' in node) {
      (node as HTMLInputElement).checked = options.checked;
    }

    if (options.attrs) {
      for (const [key, val] of Object.entries(options.attrs)) {
        if (val === null || val === undefined || val === false) continue;
        node.setAttribute(key, val === true ? '' : String(val));
      }
    }

    if (options.dataset) {
      for (const [key, val] of Object.entries(options.dataset)) {
        if (val !== undefined) node.dataset[key] = val;
      }
    }

    if (options.on) {
      for (const [eventName, handler] of Object.entries(options.on)) {
        if (handler) {
          node.addEventListener(eventName, handler as EventListener);
        }
      }
    }
  }

  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }

  return node;
}

export function clear(node: Element): void {
  node.replaceChildren();
}

export function applyInstantMode(target: HTMLElement, instant: boolean): void {
  if (instant) {
    target.setAttribute('data-instant', '');
    target.classList.remove('has-stagger');
  } else {
    target.removeAttribute('data-instant');
  }
}

export function triggerPointerStagger(target: HTMLElement, instant: boolean): void {
  if (instant) {
    target.classList.remove('has-stagger');
    return;
  }
  target.classList.remove('has-stagger');
  // Force restart only on pointer-initiated open
  void target.offsetWidth;
  target.classList.add('has-stagger');
}

export function clearInstantAfterFrame(target: HTMLElement): void {
  requestAnimationFrame(() => {
    target.removeAttribute('data-instant');
  });
}

export function resolveTablistNextIndex(
  currentIndex: number,
  count: number,
  key: string,
  isRtl = true
): number | null {
  if (count <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  if (key === 'ArrowLeft') {
    return isRtl
      ? (currentIndex + 1) % count
      : (currentIndex - 1 + count) % count;
  }
  if (key === 'ArrowRight') {
    return isRtl
      ? (currentIndex - 1 + count) % count
      : (currentIndex + 1) % count;
  }
  return null;
}

export function bindTablistKeyboard(
  tablist: HTMLElement,
  onActivate: (index: number) => void
): void {
  tablist.addEventListener('keydown', (ev) => {
    const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
    if (tabs.length < 2) return;
    const currentIdx = tabs.findIndex((t) => t === document.activeElement);
    if (currentIdx === -1) return;
    const isRtl = getComputedStyle(tablist).direction !== 'ltr';
    const nextIdx = resolveTablistNextIndex(currentIdx, tabs.length, ev.key, isRtl);
    if (nextIdx === null || nextIdx === currentIdx) return;
    ev.preventDefault();
    onActivate(nextIdx);
    const updatedTabs = tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    updatedTabs[nextIdx]?.focus();
  });
}

export function anchorPopoverToTrigger(
  popoverEl: HTMLElement,
  triggerEl: HTMLElement,
  align: 'start' | 'end' = 'start'
): void {
  const rect = triggerEl.getBoundingClientRect();
  const margin = 12;
  const top = Math.min(window.innerHeight - 120, Math.round(rect.bottom + 8));
  popoverEl.style.top = `${top}px`;
  popoverEl.style.insetBlockStart = `${top}px`;

  const popWidth = popoverEl.offsetWidth || 320;
  let left: number;
  if (align === 'start') {
    // RTL start edge = trigger's right edge
    left = rect.right - popWidth;
    // Keep top-right popovers clear of the centered hero clock on desktop viewports
    if (window.innerWidth >= 1040 && left < window.innerWidth / 2 + 120) {
      const sidePad = Math.max(16, Math.min(32, Math.round(window.innerWidth * 0.03)));
      left = Math.max(left, window.innerWidth - popWidth - sidePad);
    }
    popoverEl.style.transformOrigin = 'top right';
  } else {
    // RTL end edge = trigger's left edge
    left = rect.left;
    popoverEl.style.transformOrigin = 'top left';
  }

  const clampedLeft = Math.max(margin, Math.min(left, window.innerWidth - popWidth - margin));
  popoverEl.style.left = `${Math.round(clampedLeft)}px`;
  popoverEl.style.right = 'auto';
}

const segmentPillMemory = new Map<string, number>();

export function attachSegmentedPill(
  group: HTMLElement,
  key: string,
  count: number,
  activeIndex: number
): void {
  if (count < 2 || activeIndex < 0 || activeIndex >= count) return;
  group.classList.add('has-pill');

  const pill = document.createElement('span');
  pill.className = 'segmented-pill';
  pill.setAttribute('aria-hidden', 'true');
  pill.style.width = `calc((100% - 6px - ${(count - 1) * 2}px) / ${count})`;

  const transformFor = (idx: number) =>
    idx === 0 ? 'translateX(0)' : `translateX(calc(${idx} * (-100% - 2px)))`;

  const prev = segmentPillMemory.get(key);
  segmentPillMemory.set(key, activeIndex);

  if (prev !== undefined && prev !== activeIndex && prev < count) {
    pill.classList.add('is-instant');
    pill.style.transform = transformFor(prev);
    group.prepend(pill);
    requestAnimationFrame(() => {
      pill.classList.remove('is-instant');
      pill.style.transform = transformFor(activeIndex);
    });
  } else {
    pill.classList.add('is-instant');
    pill.style.transform = transformFor(activeIndex);
    group.prepend(pill);
  }
}

export function enableDialogBackdropFallback(dialog: HTMLDialogElement): void {
  if ('closedBy' in HTMLDialogElement.prototype) return;

  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      rect.top <= event.clientY &&
      event.clientY <= rect.top + rect.height &&
      rect.left <= event.clientX &&
      event.clientX <= rect.left + rect.width;
    if (!inside) {
      dialog.close();
    }
  });
}

export function monogramFor(title: string, url: string): { letter: string; bg: string; fg: string } {
  const cleaned = title.trim() || url.replace(/^https?:\/\/(www\.)?/, '');
  const letter = Array.from(cleaned)[0]?.toUpperCase() ?? '•';

  let hash = 0;
  for (let i = 0; i < url.length; i++) {
    hash = (hash * 31 + url.charCodeAt(i)) | 0;
  }

  const palette = [
    { bg: 'light-dark(#e0f2fe, #0c2d42)', fg: 'light-dark(#0369a1, #7dd3fc)' },
    { bg: 'light-dark(#ccfbf1, #092e2b)', fg: 'light-dark(#0f766e, #5eead4)' },
    { bg: 'light-dark(#fef3c7, #332206)', fg: 'light-dark(#b45309, #fcd34d)' },
    { bg: 'light-dark(#ffe4e6, #38101b)', fg: 'light-dark(#be123c, #fda4af)' },
    { bg: 'light-dark(#e4e4e7, #27272a)', fg: 'light-dark(#3f3f46, #d4d4d8)' },
    { bg: 'light-dark(#dcfce7, #0b2e1b)', fg: 'light-dark(#15803d, #86efac)' },
  ] as const;

  const picked = palette[Math.abs(hash) % palette.length]!;
  return { letter, bg: picked.bg, fg: picked.fg };
}
