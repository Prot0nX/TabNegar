import { el } from './dom';

let dismissTimer: number | undefined;
let hideTimer: number | undefined;

export function showToast(message: string, variant: 'default' | 'error' = 'default'): void {
  const region = document.getElementById('toast-region');
  if (!region) return;

  if (dismissTimer !== undefined) {
    window.clearTimeout(dismissTimer);
    dismissTimer = undefined;
  }
  if (hideTimer !== undefined) {
    window.clearTimeout(hideTimer);
    hideTimer = undefined;
  }

  const pill = el('div', {
    className: variant === 'error' ? 'toast-pill is-error' : 'toast-pill',
    text: message,
  });

  region.replaceChildren(pill);

  // Promote toast into Top Layer so it always renders above open <dialog> drawers
  if (typeof region.showPopover === 'function') {
    try {
      if (region.matches(':popover-open')) {
        region.hidePopover();
      }
      region.showPopover();
    } catch {
      // ignore if already open or unsupported
    }
  }

  dismissTimer = window.setTimeout(() => {
    pill.classList.add('is-leaving');
    hideTimer = window.setTimeout(() => {
      if (region.contains(pill)) {
        region.replaceChildren();
        if (typeof region.hidePopover === 'function') {
          try {
            if (region.matches(':popover-open')) region.hidePopover();
          } catch {
            // ignore
          }
        }
      }
    }, 200);
  }, 2400);
}
