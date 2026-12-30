import {
  applyInstantMode,
  attachSegmentedPill,
  bindTablistKeyboard,
  clear,
  clearInstantAfterFrame,
  el,
  enableDialogBackdropFallback,
} from '../core/dom';
import { icon } from '../core/icons';
import { formatDigits } from '../core/numerals';
import { MAX_NOTES_LENGTH, MAX_TODOS, MAX_TODO_LENGTH } from '../core/sanitize';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { TodoItem } from '../core/types';

export interface NotesController {
  open(instant?: boolean): void;
  close(instant?: boolean): void;
  toggle(instant?: boolean): void;
  isOpen(): boolean;
}

export function mountNotesDrawer(
  dialog: HTMLDialogElement,
  triggerBtn: HTMLButtonElement,
  badgeEl: HTMLElement,
  store: Store
): NotesController {
  enableDialogBackdropFallback(dialog);

  let activeTab: 'todos' | 'notes' = 'todos';
  let saveTimer: number | undefined;
  let pendingNotesDraft: string | null = null;
  let saveStatus: 'saved' | 'saving' = 'saved';
  let justCheckedId: string | null = null;

  function flushPendingNotes(): void {
    if (saveTimer !== undefined) {
      window.clearTimeout(saveTimer);
      saveTimer = undefined;
    }
    if (pendingNotesDraft !== null) {
      const draft = pendingNotesDraft;
      pendingNotesDraft = null;
      void store.setNotes(draft);
    }
  }

  window.addEventListener('pagehide', flushPendingNotes);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushPendingNotes();
  });

  const todosTabBtn = el('button', {
    className: 'segmented-btn',
    type: 'button',
    role: 'tab',
    text: 'کارها',
    attrs: { 'aria-selected': 'true' },
    on: {
      click: () => {
        flushPendingNotes();
        activeTab = 'todos';
        renderBody();
      },
    },
  });

  const notesTabBtn = el('button', {
    className: 'segmented-btn',
    type: 'button',
    role: 'tab',
    text: 'یادداشت',
    attrs: { 'aria-selected': 'false' },
    on: {
      click: () => {
        activeTab = 'notes';
        renderBody();
      },
    },
  });

  const tabList = el(
    'div',
    { className: 'segmented', role: 'tablist', attrs: { 'aria-label': 'بخش کارها و یادداشت' } },
    todosTabBtn,
    notesTabBtn
  );
  bindTablistKeyboard(tabList, (idx) => {
    if (idx === 0) {
      flushPendingNotes();
      activeTab = 'todos';
    } else {
      activeTab = 'notes';
    }
    renderBody();
  });

  const closeBtn = el(
    'button',
    {
      className: 'btn-icon',
      type: 'button',
      attrs: { 'aria-label': 'بستن پنل کارها و یادداشت' },
      on: { click: () => close(false) },
    },
    icon('x', 18)
  );

  const body = el('div', { className: 'drawer-body' });

  // Persistent Tasks add-input & dynamic list slot so typing never loses focus
  const todoAddInput = el('input', {
    className: 'field-input',
    type: 'text',
    placeholder: 'کار جدید بنویسید و Enter بزنید…',
    attrs: { maxlength: MAX_TODO_LENGTH, 'aria-label': 'کار جدید' },
  });

  const todoAddForm = el(
    'form',
    {
      className: 'todo-form',
      on: {
        submit: async (ev) => {
          ev.preventDefault();
          const text = todoAddInput.value.trim().slice(0, MAX_TODO_LENGTH);
          if (!text) return;
          const { todos: current, settings } = store.getState();
          if (current.length >= MAX_TODOS) {
            showToast(`حداکثر ${formatDigits(MAX_TODOS, settings.numerals)} کار قابل ثبت است.`, 'error');
            return;
          }
          const next: TodoItem[] = [
            { id: `td-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, text, done: false, createdAt: Date.now() },
            ...current,
          ];
          const ok = await store.setTodos(next);
          if (ok) {
            todoAddInput.value = '';
          }
          todoAddInput.focus();
        },
      },
    },
    todoAddInput,
    el('button', { className: 'btn btn-primary', type: 'submit', text: 'افزودن' })
  );

  const todosListSlot = el('div', { attrs: { style: 'display: flex; flex-direction: column; gap: 12px;' } });

  dialog.append(
    el('div', { className: 'drawer-header' }, tabList, closeBtn),
    body
  );

  function syncBadge(): void {
    const { todos, settings } = store.getState();
    const pending = todos.filter((t) => !t.done).length;
    badgeEl.hidden = pending === 0;
    badgeEl.textContent = formatDigits(pending, settings.numerals);
  }

  function renderTodosListOnly(): void {
    const { todos, settings } = store.getState();
    const { numerals } = settings;
    const pending = todos.filter((t) => !t.done).length;
    todosTabBtn.textContent =
      pending > 0 ? `کارها (${formatDigits(pending, numerals)})` : 'کارها';

    clear(todosListSlot);

    if (todos.length === 0) {
      todosListSlot.appendChild(
        el(
          'div',
          { className: 'empty-state' },
          icon('check-square', 22),
          el('div', { text: 'فهرست کارها خالی است. اولین کار امروز را اضافه کنید.' })
        )
      );
      return;
    }

    const list = el('ul', { className: 'todo-list' });
    for (const item of todos) {
      const check = el('input', {
        className: 'todo-check-native',
        type: 'checkbox',
        checked: item.done,
        attrs: { 'aria-label': `تغییر وضعیت «${item.text}»` },
        on: {
          change: async () => {
            justCheckedId = check.checked ? item.id : null;
            const next = store.getState().todos.map((t) =>
              t.id === item.id ? { ...t, done: check.checked } : t
            );
            await store.setTodos(next);
          },
        },
      });

      const checkSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      checkSvg.setAttribute('viewBox', '0 0 16 16');
      checkSvg.setAttribute('fill', 'none');
      checkSvg.setAttribute('stroke', 'currentColor');
      checkSvg.setAttribute('stroke-width', '2.2');
      checkSvg.setAttribute('stroke-linecap', 'round');
      checkSvg.setAttribute('stroke-linejoin', 'round');
      checkSvg.setAttribute('aria-hidden', 'true');
      checkSvg.setAttribute('class', 'todo-check-svg');
      const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('points', '3.2 8.4 6.5 11.6 13 4.8');
      poly.setAttribute(
        'class',
        justCheckedId === item.id ? 'todo-check-path is-drawing' : 'todo-check-path'
      );
      checkSvg.appendChild(poly);

      const checkWrap = el(
        'label',
        { className: 'todo-check-wrap' },
        check,
        el('span', { className: 'todo-check-visual' }, checkSvg)
      );

      const delBtn = el(
        'button',
        {
          className: 'btn-icon',
          type: 'button',
          attrs: { 'aria-label': `حذف «${item.text}»` },
          on: {
            click: async () => {
              const previous = store.getState().todos;
              const next = previous.filter((t) => t.id !== item.id);
              const ok = await store.setTodos(next);
              if (ok) {
                showToast('کار حذف شد', 'default', {
                  action: {
                    label: 'بازگردانی',
                    onClick: () => {
                      void store.setTodos(previous);
                    },
                  },
                });
              }
            },
          },
        },
        icon('trash', 15)
      );

      list.appendChild(
        el(
          'li',
          { className: item.done ? 'todo-item is-done' : 'todo-item' },
          checkWrap,
          el('span', { className: 'todo-text' }, el('span', { className: 'todo-text-strike', text: item.text })),
          delBtn
        )
      );
    }
    justCheckedId = null;

    const completed = todos.length - pending;

    const footer = el(
      'div',
      { className: 'todo-footer' },
      el('span', {
        text: `${formatDigits(pending, numerals)} کار باقی‌مانده`,
      }),
      completed > 0
        ? el('button', {
            className: 'btn btn-ghost',
            type: 'button',
            text: `پاک‌سازی انجام‌شده‌ها (${formatDigits(completed, numerals)})`,
            on: {
              click: async () => {
                const previous = store.getState().todos;
                const next = previous.filter((t) => !t.done);
                const ok = await store.setTodos(next);
                if (ok) {
                  showToast('کارهای انجام‌شده پاک شد', 'default', {
                    action: {
                      label: 'بازگردانی',
                      onClick: () => {
                        void store.setTodos(previous);
                      },
                    },
                  });
                }
              },
            },
          })
        : null
    );

    todosListSlot.append(list, footer);
  }

  function renderTodosTab(): void {
    body.append(todoAddForm, todosListSlot);
    renderTodosListOnly();
  }

  function renderNotesTab(): void {
    const { notes, settings } = store.getState();
    const { numerals } = settings;

    const textarea = el('textarea', {
      className: 'notes-textarea',
      placeholder: 'یادداشت آزاد خود را اینجا بنویسید — به‌صورت خودکار ذخیره می‌شود…',
      attrs: { maxlength: MAX_NOTES_LENGTH, 'aria-label': 'یادداشت آزاد' },
    });
    textarea.value = notes;

    const counterEl = el('span');
    const statusEl = el('span', {
      text: saveStatus === 'saving' ? 'در حال ذخیره…' : 'ذخیره شد',
    });

    function updateCounter(): void {
      const text = textarea.value;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      counterEl.textContent = `${formatDigits(words, numerals)} واژه · ${formatDigits(
        text.length,
        numerals
      )} کاراکتر`;
    }

    textarea.addEventListener('input', () => {
      updateCounter();
      pendingNotesDraft = textarea.value;
      saveStatus = 'saving';
      statusEl.textContent = 'در حال ذخیره…';

      if (saveTimer !== undefined) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(async () => {
        const draft = textarea.value;
        pendingNotesDraft = null;
        const ok = await store.setNotes(draft);
        saveStatus = 'saved';
        statusEl.textContent = ok ? 'ذخیره شد' : 'خطا در ذخیره';
      }, 250);
    });

    updateCounter();

    body.appendChild(
      el(
        'div',
        { className: 'notes-wrap' },
        textarea,
        el('div', { className: 'notes-status' }, counterEl, statusEl)
      )
    );
  }

  function renderBody(): void {
    const { todos, settings } = store.getState();
    const pending = todos.filter((t) => !t.done).length;

    todosTabBtn.textContent =
      pending > 0 ? `کارها (${formatDigits(pending, settings.numerals)})` : 'کارها';
    todosTabBtn.setAttribute('aria-selected', activeTab === 'todos' ? 'true' : 'false');
    notesTabBtn.setAttribute('aria-selected', activeTab === 'notes' ? 'true' : 'false');
    tabList.querySelector('.segmented-pill')?.remove();
    attachSegmentedPill(tabList, 'notes-tabs', 2, activeTab === 'todos' ? 0 : 1);

    clear(body);
    if (activeTab === 'todos') {
      renderTodosTab();
    } else {
      renderNotesTab();
    }
  }

  function open(instant = false): void {
    applyInstantMode(dialog, instant);
    if (!dialog.open) {
      dialog.showModal();
      triggerBtn.setAttribute('aria-expanded', 'true');
      renderBody();
      clearInstantAfterFrame(dialog);
      const firstInput = body.querySelector<HTMLElement>('input, textarea');
      firstInput?.focus();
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
    flushPendingNotes();
    triggerBtn.setAttribute('aria-expanded', 'false');
  });

  triggerBtn.addEventListener('click', () => toggle(false));

  store.subscribe((_, changed) => {
    if (changed === 'todos' || changed === 'settings' || changed === 'all') {
      syncBadge();
      if (dialog.open && activeTab === 'todos') {
        renderTodosListOnly();
      }
    }
    if (dialog.open && activeTab === 'notes' && changed === 'all') {
      renderBody();
    }
  });

  syncBadge();

  return {
    open,
    close,
    toggle,
    isOpen: () => dialog.open,
  };
}
