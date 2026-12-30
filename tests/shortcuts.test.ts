import { describe, expect, it } from 'vitest';
import { resolveShortcutAction } from '../src/features/shortcuts';

function fakeTarget(tagName: string, isContentEditable = false) {
  return { tagName, isContentEditable } as unknown as EventTarget;
}

describe('layout-independent keyboard shortcuts (Review Focus #4)', () => {
  it('resolves physical codes even when Persian keyboard layout is active', () => {
    const body = fakeTarget('BODY');
    expect(resolveShortcutAction({ code: 'KeyC', key: 'ز', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('calendar');
    expect(resolveShortcutAction({ code: 'KeyB', key: 'ذ', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('bookmarks');
    expect(resolveShortcutAction({ code: 'KeyN', key: 'د', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('notes');
    expect(resolveShortcutAction({ code: 'KeyT', key: 'ف', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('timer');
    expect(resolveShortcutAction({ code: 'KeyZ', key: 'ظ', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('zen');
    expect(resolveShortcutAction({ code: 'Comma', key: 'و', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('settings');
    expect(resolveShortcutAction({ code: 'Slash', key: '/', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('search');
    expect(resolveShortcutAction({ code: 'KeyK', key: 'ن', ctrlKey: true, metaKey: false, altKey: false, target: body })).toBe('search');
    expect(resolveShortcutAction({ code: 'KeyK', key: 'k', ctrlKey: false, metaKey: true, altKey: false, target: body })).toBe('search');
    expect(resolveShortcutAction({ code: 'Escape', key: 'Escape', ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('escape');
  });

  it('never hijacks typing inside inputs, textareas, selects, or contentEditable', () => {
    const input = fakeTarget('INPUT');
    const textarea = fakeTarget('TEXTAREA');
    const select = fakeTarget('SELECT');
    const editable = fakeTarget('DIV', true);

    expect(resolveShortcutAction({ code: 'KeyC', key: 'c', ctrlKey: false, metaKey: false, altKey: false, target: input })).toBeNull();
    expect(resolveShortcutAction({ code: 'KeyN', key: 'د', ctrlKey: false, metaKey: false, altKey: false, target: textarea })).toBeNull();
    expect(resolveShortcutAction({ code: 'Slash', key: '/', ctrlKey: false, metaKey: false, altKey: false, target: select })).toBeNull();
    expect(resolveShortcutAction({ code: 'Comma', key: ',', ctrlKey: false, metaKey: false, altKey: false, target: editable })).toBeNull();

    // Ctrl+K and Escape still work inside inputs
    expect(resolveShortcutAction({ code: 'KeyK', key: 'k', ctrlKey: true, metaKey: false, altKey: false, target: input })).toBe('search');
    expect(resolveShortcutAction({ code: 'Escape', key: 'Escape', ctrlKey: false, metaKey: false, altKey: false, target: input })).toBe('escape');
  });

  it('ignores single-letter shortcuts when Ctrl, Meta, or Alt modifiers are held (e.g. Ctrl+C)', () => {
    const body = fakeTarget('BODY');
    expect(resolveShortcutAction({ code: 'KeyC', key: 'c', ctrlKey: true, metaKey: false, altKey: false, target: body })).toBeNull();
    expect(resolveShortcutAction({ code: 'KeyB', key: 'b', ctrlKey: false, metaKey: true, altKey: false, target: body })).toBeNull();
    expect(resolveShortcutAction({ code: 'KeyN', key: 'n', ctrlKey: false, metaKey: false, altKey: true, target: body })).toBeNull();
  });

  it('ignores already defaultPrevented, repeated, or IME-composing keyboard events', () => {
    const body = fakeTarget('BODY');
    expect(resolveShortcutAction({ code: 'Escape', key: 'Escape', ctrlKey: false, metaKey: false, altKey: false, target: body, defaultPrevented: true })).toBeNull();
    expect(resolveShortcutAction({ code: 'KeyC', key: 'c', ctrlKey: false, metaKey: false, altKey: false, target: body, repeat: true })).toBeNull();
    expect(resolveShortcutAction({ code: 'KeyC', key: 'c', ctrlKey: false, metaKey: false, altKey: false, target: body, isComposing: true })).toBeNull();
  });

  it('resolves ? (Shift+Slash in English or Persian layout) to help while keeping / as search', () => {
    const body = fakeTarget('BODY');
    expect(resolveShortcutAction({ code: 'Slash', key: '?', shiftKey: true, ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('help');
    expect(resolveShortcutAction({ code: 'Slash', key: '؟', shiftKey: true, ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('help');
    expect(resolveShortcutAction({ code: 'Slash', key: '/', shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, target: body })).toBe('search');
  });
});
