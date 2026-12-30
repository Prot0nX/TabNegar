export type ShortcutAction =
  | 'search'
  | 'calendar'
  | 'bookmarks'
  | 'notes'
  | 'timer'
  | 'zen'
  | 'settings'
  | 'help'
  | 'escape';

export interface ShortcutEventLike {
  code: string;
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey?: boolean;
  target: EventTarget | null;
  defaultPrevented?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
}

export interface ShortcutHandlers {
  onSearch(): void;
  onCalendar(): void;
  onBookmarks(): void;
  onNotes(): void;
  onTimer(): void;
  onZen(): void;
  onSettings(): void;
  onHelp?: () => void;
  onEscape(): void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  if (el.isContentEditable) return true;
  const tag = el.tagName?.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export function resolveShortcutAction(event: ShortcutEventLike): ShortcutAction | null {
  if (event.defaultPrevented || event.repeat || event.isComposing) {
    return null;
  }

  if (event.code === 'Escape' || event.key === 'Escape') {
    return 'escape';
  }

  if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === 'KeyK') {
    return 'search';
  }

  if (event.ctrlKey || event.metaKey || event.altKey) {
    return null;
  }

  if (isEditableTarget(event.target)) {
    return null;
  }

  if (event.key === '?' || event.key === '؟') {
    return 'help';
  }

  switch (event.code) {
    case 'Slash':
      return event.shiftKey ? 'help' : 'search';
    case 'KeyC':
      return 'calendar';
    case 'KeyB':
      return 'bookmarks';
    case 'KeyN':
      return 'notes';
    case 'KeyT':
      return 'timer';
    case 'KeyZ':
      return 'zen';
    case 'Comma':
      return 'settings';
    default:
      return null;
  }
}

export function bindGlobalShortcuts(handlers: ShortcutHandlers): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    const action = resolveShortcutAction(event);
    if (!action) return;

    if (action === 'escape') {
      handlers.onEscape();
      return;
    }

    event.preventDefault();
    switch (action) {
      case 'search':
        handlers.onSearch();
        break;
      case 'calendar':
        handlers.onCalendar();
        break;
      case 'bookmarks':
        handlers.onBookmarks();
        break;
      case 'notes':
        handlers.onNotes();
        break;
      case 'timer':
        handlers.onTimer();
        break;
      case 'zen':
        handlers.onZen();
        break;
      case 'settings':
        handlers.onSettings();
        break;
      case 'help':
        handlers.onHelp?.();
        break;
    }
  };

  window.addEventListener('keydown', onKeyDown);
  return () => window.removeEventListener('keydown', onKeyDown);
}
