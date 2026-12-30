import {
  applyInstantMode,
  clear,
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
  let saveStatus: 'saved' | 'saving' = 'saved';

  const todosTabBtn = el('button', {
    className: 'segmented-btn',
    type: 'button',
    role: 'tab',
    text: 'کارها',
    attrs: { 'aria-selected': 'true' },
    on: {
      click: () => {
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
        className: 'todo-check',
        type: 'checkbox',
        checked: item.done,
        attrs: { 'aria-label': `تغییر وضعیت «${item.text}»` },
        on: {
          change: async () => {
            const next = store.getState().todos.map((t) =>
              t.id === item.id ? { ...t, done: check.checked } : t
            );
            await store.setTodos(next);
          },
        },
      });

      const delBtn = el(
        'button',
        {
          className: 'btn-icon',
          type: 'button',
          attrs: { 'aria-label': `حذف «${item.text}»` },
          on: {
            click: async () => {
              const next = store.getState().todos.filter((t) => t.id !== item.id);
              await store.setTodos(next);
            },
          },
        },
        icon('trash', 15)
      );

      list.appendChild(
        el(
          'li',
          { className: item.done ? 'todo-item is-done' : 'todo-item' },
          check,
          el('span', { className: 'todo-text', text: item.text }),
          delBtn
        )
      );
    }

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
                const next = store.getState().todos.filter((t) => !t.done);
                await store.setTodos(next);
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
      saveStatus = 'saving';
      statusEl.textContent = 'در حال ذخیره…';

      if (saveTimer !== undefined) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(async () => {
        const ok = await store.setNotes(textarea.value);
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
