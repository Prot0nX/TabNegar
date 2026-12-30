import { clear, el } from '../core/dom';
import { formatDigits, pad2 } from '../core/numerals';
import type { Store } from '../core/store';

export function getPersianGreeting(hour: number, userName: string): string {
  let base: string;
  if (hour >= 5 && hour <= 11) {
    base = 'صبح بخیر';
  } else if (hour >= 12 && hour <= 15) {
    base = 'ظهر بخیر';
  } else if (hour >= 16 && hour <= 19) {
    base = 'عصر بخیر';
  } else {
    base = 'شب بخیر';
  }

  const trimmed = userName.trim();
  return trimmed ? `${base}، ${trimmed}` : base;
}

export function mountClock(container: HTMLElement, store: Store): { destroy(): void } {
  const block = el('section', { className: 'clock-block', attrs: { 'aria-label': 'ساعت و سلام' } });
  const timeEl = el('div', { className: 'clock-time', dir: 'ltr' });
  const greetingEl = el('p', { className: 'clock-greeting' });
  block.append(timeEl, greetingEl);
  container.appendChild(block);

  let timerId: number | undefined;
  let prevRenderedTime = '';

  function clearTimer(): void {
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      timerId = undefined;
    }
  }

  function render(): void {
    const { settings } = store.getState();
    const showClock = settings.visibility.clock;
    const showGreeting = settings.visibility.greeting;

    block.hidden = !showClock && !showGreeting;
    timeEl.hidden = !showClock;
    greetingEl.hidden = !showGreeting;

    if (!showClock && !showGreeting) {
      clearTimer();
      return;
    }

    const now = new Date();
    const hours24 = now.getHours();
    const minutes = now.getMinutes();
    const seconds = now.getSeconds();

    if (showClock) {
      const displayHour = settings.clock24h ? hours24 : hours24 % 12 || 12;
      const baseTime = settings.showSeconds
        ? `${pad2(displayHour)}:${pad2(minutes)}:${pad2(seconds)}`
        : `${pad2(displayHour)}:${pad2(minutes)}`;
      const formatted = formatDigits(baseTime, settings.numerals);

      if (formatted !== prevRenderedTime || timeEl.childNodes.length === 0) {
        const chars = Array.from(formatted);
        const prevChars = Array.from(prevRenderedTime);
        const sameShape = prevChars.length === chars.length;

        clear(timeEl);
        chars.forEach((ch, idx) => {
          if (ch === ':') {
            timeEl.appendChild(el('span', { className: 'clock-colon', text: ':' }));
          } else {
            const changed = sameShape && prevChars[idx] !== ch;
            timeEl.appendChild(
              el('span', {
                className: changed ? 'clock-digit is-ticking' : 'clock-digit',
                text: ch,
              })
            );
          }
        });

        if (!settings.clock24h) {
          timeEl.appendChild(
            el('span', {
              className: 'clock-period',
              text: hours24 >= 12 ? 'ب.ظ' : 'ق.ظ',
            })
          );
        }
        prevRenderedTime = formatted;
      }
    }

    if (showGreeting) {
      greetingEl.textContent = getPersianGreeting(hours24, settings.userName);
    }

    scheduleNext(now, settings.showSeconds);
  }

  function scheduleNext(now: Date, showSeconds: boolean): void {
    clearTimer();
    if (document.hidden) return;
    const delayMs = showSeconds
      ? 1000 - now.getMilliseconds() + 15
      : (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 25;
    timerId = window.setTimeout(render, Math.max(100, delayMs));
  }

  const onVisibility = (): void => {
    if (document.hidden) {
      clearTimer();
    } else {
      render();
    }
  };

  document.addEventListener('visibilitychange', onVisibility);
  const unsubscribe = store.subscribe((_, changed) => {
    if (changed === 'settings' || changed === 'all') {
      prevRenderedTime = '';
      render();
    }
  });
  render();

  return {
    destroy() {
      clearTimer();
      document.removeEventListener('visibilitychange', onVisibility);
      unsubscribe();
    },
  };
}
