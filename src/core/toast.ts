import { el } from './dom';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  action?: ToastAction;
  durationMs?: number;
}

let dismissTimer: number | undefined;
let hideTimer: number | undefined;

export function showToast(
  message: string,
  variant: 'default' | 'error' = 'default',
  options?: ToastOptions
): void {
  const regionEl = document.getElementById('toast-region');
  if (!regionEl) return;
  const region: HTMLElement = regionEl;

  function clearTimers(): void {
    if (dismissTimer !== undefined) {
      window.clearTimeout(dismissTimer);
      dismissTimer = undefined;
    }
    if (hideTimer !== undefined) {
      window.clearTimeout(hideTimer);
      hideTimer = undefined;
    }
  }

  clearTimers();

  const durationMs =
    options?.durationMs ?? (options?.action ? 5000 : variant === 'error' ? 4500 : 2600);

  const pill = el(
    'div',
    {
      className: variant === 'error' ? 'toast-pill is-error' : 'toast-pill',
    },
    el('span', { className: 'toast-msg', text: message })
  );

  const openDialog = document.querySelector<HTMLDialogElement>('dialog[open]');
  const desiredParent: HTMLElement = openDialog ?? document.body;
  if (region.parentElement !== desiredParent) {
    desiredParent.appendChild(region);
  }

  function restoreToBody(): void {
    if (region.parentElement !== document.body) {
      document.body.appendChild(region);
    }
  }

  function closeNow(): void {
    clearTimers();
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
        restoreToBody();
      }
    }, 180);
  }

  if (openDialog) {
    openDialog.addEventListener(
      'close',
      () => {
        if (region.parentElement === openDialog) {
          const stillOpen = region.contains(pill);
          document.body.appendChild(region);
          if (stillOpen && typeof region.showPopover === 'function') {
            try {
              region.showPopover();
            } catch {
              // ignore
            }
          }
        }
      },
      { once: true }
    );
  }

  function scheduleDismiss(delay: number): void {
    clearTimers();
    dismissTimer = window.setTimeout(closeNow, delay);
  }

  if (options?.action) {
    const { label, onClick } = options.action;
    let acted = false;
    pill.appendChild(
      el('button', {
        className: 'toast-action-btn',
        type: 'button',
        text: label,
        on: {
          click: () => {
            if (acted) return;
            acted = true;
            closeNow();
            onClick();
          },
        },
      })
    );
  }

  // Pause auto-dismiss while hovering or focusing inside toast
  pill.addEventListener('pointerenter', clearTimers);
  pill.addEventListener('pointerleave', () => scheduleDismiss(1600));
  pill.addEventListener('focusin', clearTimers);
  pill.addEventListener('focusout', () => scheduleDismiss(1800));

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

  scheduleDismiss(durationMs);
}
