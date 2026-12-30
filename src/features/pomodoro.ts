import {
  anchorPopoverToTrigger,
  applyInstantMode,
  attachSegmentedPill,
  clear,
  clearInstantAfterFrame,
  el,
} from '../core/dom';
import { icon } from '../core/icons';
import { formatDigits, pad2 } from '../core/numerals';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { NumeralSystem, PomodoroState } from '../core/types';

export interface PomodoroController {
  toggle(instant?: boolean): void;
  close(instant?: boolean): void;
  isOpen(): boolean;
}

export function getEffectiveRemainingMs(state: PomodoroState, nowMs = Date.now()): number {
  if (state.running && state.endAt !== null) {
    return Math.max(0, state.endAt - nowMs);
  }
  return Math.max(0, state.remainingMs);
}

export function formatCountdown(ms: number, numerals: NumeralSystem): string {
  const totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return formatDigits(`${pad2(mins)}:${pad2(secs)}`, numerals);
}

export function getPomodoroProgress(state: PomodoroState, nowMs = Date.now()): number {
  const totalMs = (state.mode === 'focus' ? state.focusMinutes : state.breakMinutes) * 60 * 1000;
  if (totalMs <= 0) return 0;
  const remaining = getEffectiveRemainingMs(state, nowMs);
  return Math.min(1, Math.max(0, 1 - remaining / totalMs));
}

export function completePomodoroCycle(state: PomodoroState): PomodoroState {
  const nextMode = state.mode === 'focus' ? 'break' : 'focus';
  const nextMinutes = nextMode === 'focus' ? state.focusMinutes : state.breakMinutes;
  return {
    ...state,
    mode: nextMode,
    running: false,
    endAt: null,
    remainingMs: nextMinutes * 60 * 1000,
  };
}

function playSoftChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft harmonic triad
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.48);
    });
    window.setTimeout(() => void ctx.close(), 1200);
  } catch {
    // Ignore if autoplay audio is restricted
  }
}

const DEFAULT_TITLE = 'تب جدید — تب‌نگار';

export function mountPomodoro(
  triggerBtn: HTMLButtonElement,
  popoverEl: HTMLElement,
  zenTimerEl: HTMLElement,
  store: Store
): PomodoroController {
  let tickTimer: number | undefined;
  let completionGuard = false;
  let chipStructureKey = '';
  let chipDigitsEl: HTMLElement | null = null;
  let chipBarEl: HTMLElement | null = null;
  let popoverStructureKey = '';
  let popDigitsEl: HTMLElement | null = null;
  let popBarFillEl: HTMLElement | null = null;

  function clearTick(): void {
    if (tickTimer !== undefined) {
      window.clearTimeout(tickTimer);
      tickTimer = undefined;
    }
  }

  function renderChipAndTitle(): void {
    const { settings, pomodoro } = store.getState();
    triggerBtn.hidden = !settings.visibility.timer;

    const remaining = getEffectiveRemainingMs(pomodoro);
    const countdown = formatCountdown(remaining, settings.numerals);
    const progress = getPomodoroProgress(pomodoro);

    if (pomodoro.running) {
      document.title = `${countdown} · ${pomodoro.mode === 'focus' ? 'تمرکز' : 'استراحت'} — تب‌نگار`;
      zenTimerEl.hidden = false;
      clear(zenTimerEl);
      zenTimerEl.append(
        icon('timer', 15),
        el('span', { dir: 'ltr', className: 'timer-zen-digits', text: countdown }),
        el('span', { className: 'chip-meta', text: pomodoro.mode === 'focus' ? 'تمرکز' : 'استراحت' })
      );
    } else {
      document.title = DEFAULT_TITLE;
      zenTimerEl.hidden = true;
    }

    if (triggerBtn.hidden) return;

    const nextChipKey = `${pomodoro.running}`;
    if (chipStructureKey === nextChipKey && pomodoro.running && chipDigitsEl && chipBarEl) {
      chipDigitsEl.textContent = countdown;
      chipBarEl.style.transform = `scaleX(${progress.toFixed(4)})`;
      return;
    }

    chipStructureKey = nextChipKey;
    clear(triggerBtn);
    triggerBtn.classList.toggle('chip-btn-icon', !pomodoro.running);
    triggerBtn.classList.toggle('is-timer-active', pomodoro.running);

    triggerBtn.appendChild(icon('timer', 16));
    if (pomodoro.running) {
      chipDigitsEl = el('span', { className: 'timer-chip-digits', dir: 'ltr', text: countdown });
      chipBarEl = el('span', { className: 'timer-chip-bar', attrs: { 'aria-hidden': 'true' } });
      chipBarEl.style.transform = `scaleX(${progress.toFixed(4)})`;
      triggerBtn.append(chipDigitsEl, chipBarEl);
    } else {
      chipDigitsEl = null;
      chipBarEl = null;
    }
  }

  function renderPopover(forceRebuild = false): void {
    const { settings, pomodoro } = store.getState();
    const { numerals } = settings;
    const remaining = getEffectiveRemainingMs(pomodoro);
    const countdown = formatCountdown(remaining, numerals);
    const progress = getPomodoroProgress(pomodoro);

    const nextKey = `${pomodoro.mode}|${pomodoro.running}|${pomodoro.muted}|${pomodoro.focusMinutes}|${pomodoro.breakMinutes}|${numerals}`;
    if (!forceRebuild && popoverStructureKey === nextKey && popDigitsEl && popBarFillEl) {
      popDigitsEl.textContent = countdown;
      popBarFillEl.style.transform = `scaleX(${progress.toFixed(4)})`;
      return;
    }
    popoverStructureKey = nextKey;

    clear(popoverEl);

    const modeSeg = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'حالت تایمر' } },
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'تمرکز',
        attrs: { 'aria-pressed': pomodoro.mode === 'focus' ? 'true' : 'false' },
        on: {
          click: () => {
            if (pomodoro.mode === 'focus') return;
            void store.setPomodoro({
              ...pomodoro,
              mode: 'focus',
              running: false,
              endAt: null,
              remainingMs: pomodoro.focusMinutes * 60 * 1000,
            });
          },
        },
      }),
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'استراحت',
        attrs: { 'aria-pressed': pomodoro.mode === 'break' ? 'true' : 'false' },
        on: {
          click: () => {
            if (pomodoro.mode === 'break') return;
            void store.setPomodoro({
              ...pomodoro,
              mode: 'break',
              running: false,
              endAt: null,
              remainingMs: pomodoro.breakMinutes * 60 * 1000,
            });
          },
        },
      })
    );
    attachSegmentedPill(modeSeg, 'pomodoro-mode', 2, pomodoro.mode === 'focus' ? 0 : 1);

    const muteBtn = el(
      'button',
      {
        className: 'btn-icon',
        type: 'button',
        title: pomodoro.muted ? 'فعال کردن صدای زنگ' : 'بی‌صدا کردن زنگ',
        attrs: { 'aria-label': pomodoro.muted ? 'فعال کردن صدای زنگ' : 'بی‌صدا کردن زنگ' },
        on: {
          click: () => void store.setPomodoro({ ...pomodoro, muted: !pomodoro.muted }),
        },
      },
      icon(pomodoro.muted ? 'volume-x' : 'volume', 15)
    );

    const topRow = el('div', { className: 'cal-top' }, modeSeg, muteBtn);

    const digits = el('div', { className: 'timer-display', dir: 'ltr', text: countdown });
    const barTrack = el('div', { className: 'timer-track', attrs: { 'aria-hidden': 'true' } });
    const barFill = el('div', { className: 'timer-fill' });
    barFill.style.transform = `scaleX(${progress.toFixed(4)})`;
    barTrack.appendChild(barFill);
    popDigitsEl = digits;
    popBarFillEl = barFill;

    const startPauseBtn = el(
      'button',
      {
        className: 'btn btn-primary',
        type: 'button',
        on: {
          click: () => {
            if (pomodoro.running) {
              const left = getEffectiveRemainingMs(pomodoro);
              void store.setPomodoro({
                ...pomodoro,
                running: false,
                endAt: null,
                remainingMs: left,
              });
            } else {
              const base =
                pomodoro.remainingMs > 1000
                  ? pomodoro.remainingMs
                  : (pomodoro.mode === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes) *
                    60 *
                    1000;
              void store.setPomodoro({
                ...pomodoro,
                running: true,
                endAt: Date.now() + base,
                remainingMs: base,
              });
            }
          },
        },
      },
      icon(pomodoro.running ? 'pause' : 'play', 15),
      el('span', { text: pomodoro.running ? 'توقف' : 'شروع' })
    );

    const resetBtn = el(
      'button',
      {
        className: 'btn btn-ghost',
        type: 'button',
        text: 'ریست',
        on: {
          click: () => {
            const mins = pomodoro.mode === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes;
            void store.setPomodoro({
              ...pomodoro,
              running: false,
              endAt: null,
              remainingMs: mins * 60 * 1000,
            });
          },
        },
      }
    );

    const presets = pomodoro.mode === 'focus' ? [15, 25, 45] : [5, 10, 15];
    const activeMins = pomodoro.mode === 'focus' ? pomodoro.focusMinutes : pomodoro.breakMinutes;
    const presetRow = el(
      'div',
      { className: 'timer-presets', role: 'group', attrs: { 'aria-label': 'مدت زمان' } },
      ...presets.map((mins) =>
        el('button', {
          className: activeMins === mins ? 'btn is-preset-active' : 'btn btn-ghost',
          type: 'button',
          text: `${formatDigits(mins, numerals)} دقیقه`,
          on: {
            click: () => {
              const patch =
                pomodoro.mode === 'focus'
                  ? { focusMinutes: mins }
                  : { breakMinutes: mins };
              void store.setPomodoro({
                ...pomodoro,
                ...patch,
                running: false,
                endAt: null,
                remainingMs: mins * 60 * 1000,
              });
            },
          },
        })
      )
    );

    popoverEl.append(
      topRow,
      digits,
      barTrack,
      el('div', { className: 'timer-actions' }, startPauseBtn, resetBtn),
      presetRow
    );
  }

  function tick(): void {
    clearTick();
    const { pomodoro } = store.getState();
    renderChipAndTitle();
    if (popoverEl.matches(':popover-open')) {
      renderPopover();
    }

    if (!pomodoro.running) return;

    const remaining = getEffectiveRemainingMs(pomodoro);
    if (remaining <= 0) {
      if (completionGuard) return;
      completionGuard = true;
      const wasFocus = pomodoro.mode === 'focus';
      if (!pomodoro.muted) playSoftChime();
      showToast(
        wasFocus
          ? 'زمان تمرکز به پایان رسید — وقت یک استراحت کوتاه!'
          : 'زمان استراحت تمام شد — آماده تمرکز بعدی هستید؟'
      );
      void store.setPomodoro(completePomodoroCycle(pomodoro)).finally(() => {
        completionGuard = false;
      });
      return;
    }

    const delay = Math.min(1000, (remaining % 1000) || 1000);
    tickTimer = window.setTimeout(tick, Math.max(200, delay));
  }

  popoverEl.addEventListener('toggle', () => {
    const open = popoverEl.matches(':popover-open');
    triggerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderPopover(true);
      anchorPopoverToTrigger(popoverEl, triggerBtn, 'end');
      clearInstantAfterFrame(popoverEl);
    }
  });

  triggerBtn.addEventListener('click', () => {
    applyInstantMode(popoverEl, false);
    popoverEl.togglePopover();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });

  store.subscribe((_, changed) => {
    if (changed === 'pomodoro' || changed === 'settings' || changed === 'all') {
      tick();
    }
  });

  tick();

  return {
    toggle(instant = false) {
      applyInstantMode(popoverEl, instant);
      popoverEl.togglePopover();
    },
    close(instant = false) {
      if (!popoverEl.matches(':popover-open')) return;
      applyInstantMode(popoverEl, instant);
      popoverEl.hidePopover();
    },
    isOpen() {
      return popoverEl.matches(':popover-open');
    },
  };
}
