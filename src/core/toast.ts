import { el } from './dom';

let dismissTimer: number | undefined;

export function showToast(message: string, variant: 'default' | 'error' = 'default'): void {
  const region = document.getElementById('toast-region');
  if (!region) return;

  if (dismissTimer !== undefined) {
    window.clearTimeout(dismissTimer);
    dismissTimer = undefined;
  }

  const pill = el('div', {
    className: variant === 'error' ? 'toast-pill is-error' : 'toast-pill',
    text: message,
  });

  region.replaceChildren(pill);

  dismissTimer = window.setTimeout(() => {
    pill.classList.add('is-leaving');
    window.setTimeout(() => {
      if (region.contains(pill)) {
        region.replaceChildren();
      }
    }, 200);
  }, 2400);
}
