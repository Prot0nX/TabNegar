import { getFaviconUrl } from '../core/chrome';
import {
  applyInstantMode,
  clear,
  el,
  enableDialogBackdropFallback,
  monogramFor,
} from '../core/dom';
import { icon } from '../core/icons';
import { MAX_QUICK_ACCESS, sanitizeUrl } from '../core/sanitize';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { QuickAccessItem } from '../core/types';

function createMonogram(title: string, url: string): HTMLElement {
  const m = monogramFor(title, url);
  const badge = el('span', { className: 'qa-monogram', text: m.letter });
  badge.style.background = m.bg;
  badge.style.color = m.fg;
  return badge;
}

export function mountQuickAccess(
  container: HTMLElement,
  store: Store
): {
  openAddModal(): void;
  closeModal(instant?: boolean): void;
  isModalOpen(): boolean;
  pinBookmark(title: string, url: string): Promise<boolean>;
} {
  const section = el('section', {
    className: 'qa-section',
    attrs: { 'aria-label': 'دسترسی سریع' },
  });
  const grid = el('div', { className: 'qa-grid' });
  section.appendChild(grid);
  container.appendChild(section);

  // Add / Edit modal dialog
  const modal = el('dialog', {
    className: 'tn-modal',
    closedby: 'any',
    attrs: { 'aria-labelledby': 'qa-modal-title' },
  });
  enableDialogBackdropFallback(modal);

  const modalTitle = el('h2', { id: 'qa-modal-title', className: 'drawer-title', text: 'افزودن سایت' });
  const titleInput = el('input', {
    id: 'qa-title-input',
    className: 'field-input',
    type: 'text',
    placeholder: 'مثلاً گیت‌هاب',
    attrs: { maxlength: 60, required: true },
  });
  const urlInput = el('input', {
    id: 'qa-url-input',
    className: 'field-input field-input-ltr',
    type: 'text',
    placeholder: 'https://github.com',
    attrs: { required: true },
  });
  const errorText = el('p', { className: 'field-error', hidden: true });

  const moveWrap = el('div', { className: 'setting-row', hidden: true });
  const moveRightBtn = el('button', { className: 'btn', type: 'button', text: 'جابه‌جایی به راست' });
  const moveLeftBtn = el('button', { className: 'btn', type: 'button', text: 'جابه‌جایی به چپ' });
  moveWrap.append(moveRightBtn, moveLeftBtn);

  const deleteBtn = el('button', { className: 'btn btn-danger', type: 'button', text: 'حذف' });
  const cancelBtn = el('button', {
    className: 'btn btn-ghost',
    type: 'button',
    text: 'انصراف',
    on: { click: () => modal.close() },
  });
  const saveBtn = el('button', { className: 'btn btn-primary', type: 'submit', text: 'ذخیره' });

  const form = el(
    'form',
    { className: 'modal-form' },
    el(
      'div',
      { className: 'drawer-header', attrs: { style: 'padding: 0 0 10px; border-block-end: 1px solid var(--border-subtle);' } },
      modalTitle,
      el(
        'button',
        {
          className: 'btn-icon',
          type: 'button',
          attrs: { 'aria-label': 'بستن پنجره' },
          on: { click: () => modal.close() },
        },
        icon('x', 18)
      )
    ),
    el(
      'div',
      { className: 'field-group' },
      el('label', { className: 'field-label', text: 'عنوان سایت', attrs: { for: 'qa-title-input' } }),
      titleInput
    ),
    el(
      'div',
      { className: 'field-group' },
      el('label', { className: 'field-label', text: 'نشانی (URL)', attrs: { for: 'qa-url-input' } }),
      urlInput
    ),
    errorText,
    moveWrap,
    el(
      'div',
      { className: 'modal-actions' },
      deleteBtn,
      el('div', { className: 'modal-actions-end' }, cancelBtn, saveBtn)
    )
  );

  modal.appendChild(form);
  document.body.appendChild(modal);

  let editingId: string | null = null;
  let draggingId: string | null = null;

  function showFormError(msg: string): void {
    errorText.textContent = msg;
    errorText.hidden = false;
  }

  function clearFormError(): void {
    errorText.textContent = '';
    errorText.hidden = true;
  }

  function openModal(item?: QuickAccessItem): void {
    clearFormError();
    if (item) {
      editingId = item.id;
      modalTitle.textContent = 'ویرایش دسترسی سریع';
      titleInput.value = item.title;
      urlInput.value = item.url;
      deleteBtn.hidden = false;
      moveWrap.hidden = store.getState().quickAccess.length < 2;
    } else {
      editingId = null;
      modalTitle.textContent = 'افزودن سایت به دسترسی سریع';
      titleInput.value = '';
      urlInput.value = '';
      deleteBtn.hidden = true;
      moveWrap.hidden = true;
    }
    modal.showModal();
    titleInput.focus();
  }

  async function reorderByDelta(id: string, delta: number): Promise<void> {
    const items = [...store.getState().quickAccess];
    const index = items.findIndex((x) => x.id === id);
    if (index === -1) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= items.length) return;
    const [moved] = items.splice(index, 1);
    if (!moved) return;
    items.splice(nextIdx, 0, moved);
    await store.setQuickAccess(items);
  }

  moveRightBtn.addEventListener('click', () => {
    if (editingId) void reorderByDelta(editingId, -1);
  });

  moveLeftBtn.addEventListener('click', () => {
    if (editingId) void reorderByDelta(editingId, 1);
  });

  deleteBtn.addEventListener('click', async () => {
    if (!editingId) return;
    const next = store.getState().quickAccess.filter((x) => x.id !== editingId);
    modal.close();
    const ok = await store.setQuickAccess(next);
    if (ok) showToast('از دسترسی سریع حذف شد');
  });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    clearFormError();

    const title = titleInput.value.trim().slice(0, 60);
    const cleanUrl = sanitizeUrl(urlInput.value);

    if (!title) {
      showFormError('لطفاً عنوان سایت را وارد کنید.');
      titleInput.focus();
      return;
    }
    if (!cleanUrl) {
      showFormError('نشانی واردشده معتبر نیست. یک نشانی http یا https وارد کنید.');
      urlInput.focus();
      return;
    }

    const current = store.getState().quickAccess;
    if (editingId) {
      const updated = current.map((item) =>
        item.id === editingId ? { ...item, title, url: cleanUrl } : item
      );
      modal.close();
      const ok = await store.setQuickAccess(updated);
      if (ok) showToast('تغییرات ذخیره شد');
    } else {
      if (current.length >= MAX_QUICK_ACCESS) {
        showFormError(`حداکثر ${MAX_QUICK_ACCESS} سایت در دسترسی سریع قابل نگهداری است.`);
        return;
      }
      const next: QuickAccessItem[] = [
        ...current,
        { id: `qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, title, url: cleanUrl },
      ];
      modal.close();
      const ok = await store.setQuickAccess(next);
      if (ok) showToast('به دسترسی سریع اضافه شد');
    }
  });

  function render(): void {
    const { settings, quickAccess } = store.getState();
    section.hidden = !settings.visibility.quickAccess;
    document.documentElement.style.setProperty('--qa-cols', String(settings.quickAccessColumns));

    clear(grid);

    for (const item of quickAccess) {
      const iconBox = el('span', { className: 'qa-icon-box' });
      const favUrl = getFaviconUrl(item.url, 64);

      if (favUrl) {
        const img = el('img', { attrs: { src: favUrl, alt: '', loading: 'lazy' } });
        img.addEventListener('error', () => {
          iconBox.replaceChildren(createMonogram(item.title, item.url));
        });
        iconBox.appendChild(img);
      } else {
        iconBox.appendChild(createMonogram(item.title, item.url));
      }

      const link = el(
        'a',
        {
          className: 'qa-link',
          href: item.url,
          title: `${item.title} — ${item.url}`,
        },
        iconBox,
        el('span', { className: 'qa-label', text: item.title })
      );

      const editBtn = el(
        'button',
        {
          className: 'qa-edit-btn',
          type: 'button',
          attrs: { 'aria-label': `ویرایش ${item.title}` },
          on: {
            click: (ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              openModal(item);
            },
          },
        },
        icon('more', 14)
      );

      const tile = el(
        'div',
        {
          className: 'qa-tile',
          draggable: true,
          dataset: { id: item.id },
          on: {
            contextmenu: (ev) => {
              ev.preventDefault();
              openModal(item);
            },
            dragstart: (ev) => {
              draggingId = item.id;
              tile.classList.add('is-dragging');
              if (ev.dataTransfer) {
                ev.dataTransfer.effectAllowed = 'move';
                ev.dataTransfer.setData('text/plain', item.id);
              }
            },
            dragover: (ev) => {
              if (!draggingId || draggingId === item.id) return;
              ev.preventDefault();
              tile.classList.add('is-drag-over');
            },
            dragleave: () => {
              tile.classList.remove('is-drag-over');
            },
            drop: async (ev) => {
              ev.preventDefault();
              tile.classList.remove('is-drag-over');
              if (!draggingId || draggingId === item.id) return;
              const items = [...store.getState().quickAccess];
              const fromIdx = items.findIndex((x) => x.id === draggingId);
              const toIdx = items.findIndex((x) => x.id === item.id);
              if (fromIdx === -1 || toIdx === -1) return;
              const [moved] = items.splice(fromIdx, 1);
              if (!moved) return;
              items.splice(toIdx, 0, moved);
              await store.setQuickAccess(items);
            },
            dragend: () => {
              draggingId = null;
              tile.classList.remove('is-dragging');
              grid.querySelectorAll('.is-drag-over').forEach((n) => n.classList.remove('is-drag-over'));
            },
          },
        },
        link,
        editBtn
      );

      grid.appendChild(tile);
    }

    if (quickAccess.length < MAX_QUICK_ACCESS) {
      const addTile = el(
        'button',
        {
          className: 'qa-add-tile',
          type: 'button',
          attrs: { 'aria-label': 'افزودن سایت به دسترسی سریع' },
          on: { click: () => openModal() },
        },
        el('span', { className: 'qa-add-box' }, icon('plus', 20)),
        el('span', { className: 'qa-label', text: 'افزودن' })
      );
      grid.appendChild(addTile);
    }
  }

  store.subscribe((_, changed) => {
    if (changed === 'quickAccess' || changed === 'settings' || changed === 'all') {
      render();
    }
  });
  render();

  return {
    openAddModal() {
      applyInstantMode(modal, false);
      openModal();
    },
    closeModal(instant = false) {
      if (!modal.open) return;
      applyInstantMode(modal, instant);
      modal.close();
    },
    isModalOpen() {
      return modal.open;
    },
    async pinBookmark(title: string, rawUrl: string): Promise<boolean> {
      const cleanUrl = sanitizeUrl(rawUrl);
      if (!cleanUrl) return false;
      const current = store.getState().quickAccess;
      const norm = cleanUrl.replace(/\/+$/, '').toLowerCase();
      if (current.some((x) => x.url.replace(/\/+$/, '').toLowerCase() === norm)) {
        showToast('این سایت از قبل در دسترسی سریع هست');
        return false;
      }
      if (current.length >= MAX_QUICK_ACCESS) {
        showToast('ظرفیت دسترسی سریع پر است', 'error');
        return false;
      }
      const next: QuickAccessItem[] = [
        ...current,
        {
          id: `qa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          title: title.trim().slice(0, 60) || new URL(cleanUrl).hostname,
          url: cleanUrl,
        },
      ];
      const ok = await store.setQuickAccess(next);
      if (ok) showToast('به دسترسی سریع پین شد');
      return ok;
    },
  };
}
