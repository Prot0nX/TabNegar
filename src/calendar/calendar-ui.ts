import {
  GREGORIAN_MONTHS_LONG,
  GREGORIAN_MONTHS_SHORT,
  GREGORIAN_WEEKDAYS_LONG,
  GREGORIAN_WEEKDAYS_SHORT,
  PERSIAN_MONTHS,
  PERSIAN_WEEKDAYS_LONG,
  PERSIAN_WEEKDAYS_SHORT,
  buildGregorianMonthGrid,
  buildJalaliMonthGrid,
  getPersianWeekdayIndex,
  isValidGregorianDate,
  isValidJalaliDate,
  toGregorian,
  toJalali,
  type CalendarCell,
} from './jalali';
import {
  getIranEvents,
  hasUncoveredLunarYear,
  isOfficialHoliday,
} from './iran-events';
import {
  applyInstantMode,
  attachSegmentedPill,
  clear,
  el,
  triggerPointerStagger,
} from '../core/dom';
import { icon } from '../core/icons';
import { formatDigits, pad2, toLatinDigits } from '../core/numerals';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { CalendarViewMode } from '../core/types';

export interface CalendarController {
  toggle(instant?: boolean): void;
  close(instant?: boolean): void;
  isOpen(): boolean;
}

export function mountCalendar(
  triggerBtn: HTMLButtonElement,
  popoverEl: HTMLElement,
  store: Store
): CalendarController {
  let mode: CalendarViewMode = 'jalali';
  let converterOpen = false;
  let converterDirection: 'j2g' | 'g2j' = 'j2g';
  let lastOpenInstant = false;
  let copyFeedbackTimer: number | undefined;

  const now = new Date();
  const todayG = { gy: now.getFullYear(), gm: now.getMonth() + 1, gd: now.getDate() };
  const todayJ = toJalali(todayG.gy, todayG.gm, todayG.gd);

  let viewJ = { jy: todayJ.jy, jm: todayJ.jm };
  let viewG = { gy: todayG.gy, gm: todayG.gm };
  let selected: { jy: number; jm: number; jd: number; gy: number; gm: number; gd: number; weekdayIndex: number } = {
    ...todayJ,
    ...todayG,
    weekdayIndex: getPersianWeekdayIndex(now),
  };

  function getTodayFresh() {
    const d = new Date();
    const g = { gy: d.getFullYear(), gm: d.getMonth() + 1, gd: d.getDate() };
    const j = toJalali(g.gy, g.gm, g.gd);
    return { ...j, ...g, weekdayIndex: getPersianWeekdayIndex(d) };
  }

  function renderTrigger(): void {
    const { numerals } = store.getState().settings;
    const t = getTodayFresh();
    const weekday = PERSIAN_WEEKDAYS_LONG[t.weekdayIndex] ?? '';
    const monthName = PERSIAN_MONTHS[t.jm - 1] ?? '';
    const faDate = formatDigits(`${weekday} ${t.jd} ${monthName} ${t.jy}`, numerals);
    const enDate = `${GREGORIAN_MONTHS_SHORT[t.gm - 1] ?? ''} ${t.gd}`;

    clear(triggerBtn);
    triggerBtn.append(
      icon('calendar', 16),
      el('span', { text: faDate }),
      el('span', { className: 'chip-sep', text: '·', attrs: { 'aria-hidden': 'true' } }),
      el('span', { className: 'chip-meta', dir: 'ltr', text: enDate })
    );
  }

  function formatGregorianSpan(cells: CalendarCell[]): string {
    const inMonth = cells.filter((c) => c.inCurrentMonth);
    const first = inMonth[0];
    const last = inMonth[inMonth.length - 1];
    if (!first || !last) return '';
    const m1 = GREGORIAN_MONTHS_SHORT[first.gm - 1] ?? '';
    const m2 = GREGORIAN_MONTHS_SHORT[last.gm - 1] ?? '';
    if (first.gm === last.gm && first.gy === last.gy) return `${m1} ${first.gy}`;
    if (first.gy === last.gy) return `${m1} – ${m2} ${first.gy}`;
    return `${m1} ${first.gy} – ${m2} ${last.gy}`;
  }

  function formatJalaliSpan(cells: CalendarCell[]): string {
    const { numerals } = store.getState().settings;
    const inMonth = cells.filter((c) => c.inCurrentMonth);
    const first = inMonth[0];
    const last = inMonth[inMonth.length - 1];
    if (!first || !last) return '';
    const m1 = PERSIAN_MONTHS[first.jm - 1] ?? '';
    const m2 = PERSIAN_MONTHS[last.jm - 1] ?? '';
    if (first.jm === last.jm && first.jy === last.jy) return formatDigits(`${m1} ${first.jy}`, numerals);
    if (first.jy === last.jy) return formatDigits(`${m1} – ${m2} ${first.jy}`, numerals);
    return formatDigits(`${m1} ${first.jy} – ${m2} ${last.jy}`, numerals);
  }

  function shiftMonth(delta: number): void {
    if (mode === 'jalali') {
      let jm = viewJ.jm + delta;
      let jy = viewJ.jy;
      if (jm < 1) {
        jm = 12;
        jy -= 1;
      } else if (jm > 12) {
        jm = 1;
        jy += 1;
      }
      viewJ = { jy, jm };
    } else {
      let gm = viewG.gm + delta;
      let gy = viewG.gy;
      if (gm < 1) {
        gm = 12;
        gy -= 1;
      } else if (gm > 12) {
        gm = 1;
        gy += 1;
      }
      viewG = { gy, gm };
    }
    renderPopover();
  }

  function jumpToday(): void {
    const t = getTodayFresh();
    viewJ = { jy: t.jy, jm: t.jm };
    viewG = { gy: t.gy, gm: t.gm };
    selected = t;
    renderPopover();
  }

  function buildConverterSection(): HTMLElement {
    const { numerals } = store.getState().settings;
    const wrap = el('div', { className: 'cal-converter' });

    const toggleHeader = el(
      'div',
      { className: 'setting-row' },
      el('span', { className: 'field-label', text: 'تبدیل تاریخ شمسی ↔ میلادی' }),
      el(
        'button',
        {
          className: 'btn btn-ghost',
          type: 'button',
          text: converterOpen ? 'بستن' : 'باز کردن',
          on: {
            click: () => {
              converterOpen = !converterOpen;
              renderPopover();
            },
          },
        }
      )
    );
    wrap.appendChild(toggleHeader);

    if (!converterOpen) return wrap;

    const dirSwitch = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'جهت تبدیل تاریخ' } },
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'شمسی به میلادی',
        attrs: { 'aria-pressed': converterDirection === 'j2g' ? 'true' : 'false' },
        on: {
          click: () => {
            converterDirection = 'j2g';
            renderPopover();
          },
        },
      }),
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'میلادی به شمسی',
        attrs: { 'aria-pressed': converterDirection === 'g2j' ? 'true' : 'false' },
        on: {
          click: () => {
            converterDirection = 'g2j';
            renderPopover();
          },
        },
      })
    );

    attachSegmentedPill(dirSwitch, 'cal-conv-dir', 2, converterDirection === 'j2g' ? 0 : 1);

    const yearInput = el('input', {
      className: 'field-input field-input-ltr',
      type: 'text',
      placeholder: converterDirection === 'j2g' ? 'سال (۱۴۰۵)' : 'Year (2026)',
      value: String(converterDirection === 'j2g' ? selected.jy : selected.gy),
      attrs: { 'aria-label': 'سال', inputmode: 'numeric' },
    });
    const monthInput = el('input', {
      className: 'field-input field-input-ltr',
      type: 'text',
      placeholder: 'ماه',
      value: String(converterDirection === 'j2g' ? selected.jm : selected.gm),
      attrs: { 'aria-label': 'ماه', inputmode: 'numeric' },
    });
    const dayInput = el('input', {
      className: 'field-input field-input-ltr',
      type: 'text',
      placeholder: 'روز',
      value: String(converterDirection === 'j2g' ? selected.jd : selected.gd),
      attrs: { 'aria-label': 'روز', inputmode: 'numeric' },
    });

    const output = el('div', { className: 'cal-conv-output' });

    function compute(): void {
      const y = Number(toLatinDigits(yearInput.value.trim()));
      const m = Number(toLatinDigits(monthInput.value.trim()));
      const d = Number(toLatinDigits(dayInput.value.trim()));

      if (converterDirection === 'j2g') {
        if (!isValidJalaliDate(y, m, d)) {
          output.textContent = 'تاریخ شمسی معتبر نیست (مثلاً سال غیرکبیسه ۳۰ اسفند ندارد).';
          output.style.color = 'var(--ink-holiday)';
          return;
        }
        const g = toGregorian(y, m, d);
        const wd = getPersianWeekdayIndex(new Date(g.gy, g.gm - 1, g.gd));
        const gMonth = GREGORIAN_MONTHS_LONG[g.gm - 1] ?? '';
        const pDay = PERSIAN_WEEKDAYS_LONG[wd] ?? '';
        output.style.color = 'var(--ink-primary)';
        clear(output);
        output.append(
          el('span', { text: `${pDay} — ` }),
          el('span', {
            dir: 'ltr',
            attrs: { style: 'unicode-bidi: isolate; display: inline-block;' },
            text: `${g.gd} ${gMonth} ${g.gy} (${g.gy}-${pad2(g.gm)}-${pad2(g.gd)})`,
          })
        );
      } else {
        if (!isValidGregorianDate(y, m, d)) {
          output.textContent = 'تاریخ میلادی معتبر نیست.';
          output.style.color = 'var(--ink-holiday)';
          return;
        }
        const j = toJalali(y, m, d);
        const wd = getPersianWeekdayIndex(new Date(y, m - 1, d));
        const pMonth = PERSIAN_MONTHS[j.jm - 1] ?? '';
        const pDay = PERSIAN_WEEKDAYS_LONG[wd] ?? '';
        output.style.color = 'var(--ink-primary)';
        clear(output);
        output.append(
          el('span', { text: formatDigits(`${pDay}، ${j.jd} ${pMonth} ${j.jy} `, numerals) }),
          el('span', {
            dir: 'ltr',
            attrs: { style: 'unicode-bidi: isolate; display: inline-block;' },
            text: formatDigits(`(${j.jy}/${pad2(j.jm)}/${pad2(j.jd)})`, numerals),
          })
        );
      }
    }

    yearInput.addEventListener('input', compute);
    monthInput.addEventListener('input', compute);
    dayInput.addEventListener('input', compute);
    compute();

    wrap.append(
      dirSwitch,
      el('div', { className: 'cal-conv-row' }, yearInput, monthInput, dayInput),
      output
    );
    return wrap;
  }

  function renderPopover(restoreFocusKey?: string): void {
    const { numerals } = store.getState().settings;
    const t = getTodayFresh();
    const prevFocusKey =
      restoreFocusKey ??
      (popoverEl.contains(document.activeElement)
        ? (document.activeElement as HTMLElement | null)?.dataset.focusKey
        : undefined);

    const isViewingToday =
      mode === 'jalali'
        ? viewJ.jy === t.jy && viewJ.jm === t.jm && selected.jy === t.jy && selected.jm === t.jm && selected.jd === t.jd
        : viewG.gy === t.gy && viewG.gm === t.gm && selected.gy === t.gy && selected.gm === t.gm && selected.gd === t.gd;

    const cells =
      mode === 'jalali'
        ? buildJalaliMonthGrid(viewJ.jy, viewJ.jm)
        : buildGregorianMonthGrid(viewG.gy, viewG.gm);

    const monthTitle =
      mode === 'jalali'
        ? formatDigits(`${PERSIAN_MONTHS[viewJ.jm - 1] ?? ''} ${viewJ.jy}`, numerals)
        : `${GREGORIAN_MONTHS_LONG[viewG.gm - 1] ?? ''} ${viewG.gy}`;

    const monthSub =
      mode === 'jalali' ? formatGregorianSpan(cells) : formatJalaliSpan(cells);

    clear(popoverEl);

    // Top row: mode switch + Today button + Close
    const modeSwitch = el(
      'div',
      { className: 'segmented', role: 'group', attrs: { 'aria-label': 'نوع تقویم' } },
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'شمسی',
        dataset: { focusKey: 'mode-jalali' },
        attrs: { 'aria-pressed': mode === 'jalali' ? 'true' : 'false' },
        on: {
          click: () => {
            if (mode === 'jalali') return;
            mode = 'jalali';
            viewJ = { jy: selected.jy, jm: selected.jm };
            renderPopover('mode-jalali');
          },
        },
      }),
      el('button', {
        className: 'segmented-btn',
        type: 'button',
        text: 'میلادی',
        dataset: { focusKey: 'mode-gregorian' },
        attrs: { 'aria-pressed': mode === 'gregorian' ? 'true' : 'false' },
        on: {
          click: () => {
            if (mode === 'gregorian') return;
            mode = 'gregorian';
            viewG = { gy: selected.gy, gm: selected.gm };
            renderPopover('mode-gregorian');
          },
        },
      })
    );

    attachSegmentedPill(modeSwitch, 'cal-mode', 2, mode === 'jalali' ? 0 : 1);

    const todayBtn = el('button', {
      className: 'btn btn-ghost',
      type: 'button',
      text: 'امروز',
      dataset: { focusKey: 'cal-today' },
      disabled: isViewingToday,
      on: { click: jumpToday },
    });

    const closeBtn = el(
      'button',
      {
        className: 'btn-icon',
        type: 'button',
        dataset: { focusKey: 'cal-close' },
        attrs: { 'aria-label': 'بستن تقویم' },
        on: { click: () => popoverEl.hidePopover() },
      },
      icon('x', 16)
    );

    const topRow = el(
      'div',
      { className: 'cal-top' },
      modeSwitch,
      el('div', { className: 'modal-actions-end' }, todayBtn, closeBtn)
    );

    // Month navigation
    const prevBtn = el(
      'button',
      {
        className: 'btn-icon',
        type: 'button',
        dataset: { focusKey: 'cal-prev' },
        attrs: { 'aria-label': 'ماه قبل' },
        on: { click: () => shiftMonth(-1) },
      },
      icon('chevron-right', 18)
    );
    const nextBtn = el(
      'button',
      {
        className: 'btn-icon',
        type: 'button',
        dataset: { focusKey: 'cal-next' },
        attrs: { 'aria-label': 'ماه بعد' },
        on: { click: () => shiftMonth(1) },
      },
      icon('chevron-left', 18)
    );

    const navRow = el(
      'div',
      { className: 'cal-nav' },
      prevBtn,
      el(
        'div',
        { className: 'cal-month-wrap' },
        el('div', { className: 'cal-month-title', text: monthTitle }),
        el('div', {
          className: 'cal-month-sub',
          dir: mode === 'jalali' ? 'ltr' : 'rtl',
          text: monthSub,
        })
      ),
      nextBtn
    );

    // Weekday headers
    const weekdaysRow = el('div', {
      className: 'cal-weekdays',
      dir: mode === 'jalali' ? 'rtl' : 'ltr',
    });

    if (mode === 'jalali') {
      PERSIAN_WEEKDAYS_SHORT.forEach((label, idx) => {
        weekdaysRow.appendChild(
          el('div', {
            className: idx === 6 ? 'cal-weekday is-friday' : 'cal-weekday',
            text: label,
          })
        );
      });
    } else {
      GREGORIAN_WEEKDAYS_SHORT.forEach((label, idx) => {
        weekdaysRow.appendChild(
          el('div', {
            className: idx === 4 ? 'cal-weekday is-friday' : 'cal-weekday',
            text: label,
          })
        );
      });
    }

    // 42 day cells
    const grid = el('div', {
      className: 'cal-grid',
      dir: mode === 'jalali' ? 'rtl' : 'ltr',
    });

    for (const cell of cells) {
      const isToday = cell.jy === t.jy && cell.jm === t.jm && cell.jd === t.jd;
      const isSelected = cell.jy === selected.jy && cell.jm === selected.jm && cell.jd === selected.jd;
      const events = getIranEvents(cell.jy, cell.jm, cell.jd);
      const isHol = isOfficialHoliday(cell.jy, cell.jm, cell.jd, cell.weekdayIndex);

      const classes = ['cal-day'];
      if (!cell.inCurrentMonth) classes.push('is-outside');
      if (isHol) classes.push('is-holiday');
      if (isToday) classes.push('is-today');
      else if (isSelected) classes.push('is-selected');

      const mainNum =
        mode === 'jalali' ? formatDigits(cell.jd, numerals) : String(cell.gd);
      const subNum =
        mode === 'jalali' ? String(cell.gd) : formatDigits(cell.jd, numerals);

      const btn = el(
        'button',
        {
          className: classes.join(' '),
          type: 'button',
          dataset: { focusKey: `day-${cell.jy}-${cell.jm}-${cell.jd}` },
          attrs: {
            'aria-label': `${PERSIAN_WEEKDAYS_LONG[cell.weekdayIndex]} ${cell.jd} ${PERSIAN_MONTHS[cell.jm - 1]} ${cell.jy}`,
            'aria-pressed': isSelected ? 'true' : 'false',
          },
          on: {
            click: () => {
              selected = {
                jy: cell.jy,
                jm: cell.jm,
                jd: cell.jd,
                gy: cell.gy,
                gm: cell.gm,
                gd: cell.gd,
                weekdayIndex: cell.weekdayIndex,
              };
              if (!cell.inCurrentMonth) {
                viewJ = { jy: cell.jy, jm: cell.jm };
                viewG = { gy: cell.gy, gm: cell.gm };
              }
              renderPopover(`day-${cell.jy}-${cell.jm}-${cell.jd}`);
            },
          },
        },
        el('span', { className: 'cal-day-main', text: mainNum }),
        el('span', { className: 'cal-day-sub', text: subNum }),
        events.length > 0 ? el('span', { className: 'cal-dot', attrs: { 'aria-hidden': 'true' } }) : null
      );

      grid.appendChild(btn);
    }

    // Selected day detail panel
    const selEvents = getIranEvents(selected.jy, selected.jm, selected.jd);
    const faFull = formatDigits(
      `${PERSIAN_WEEKDAYS_LONG[selected.weekdayIndex]}، ${selected.jd} ${PERSIAN_MONTHS[selected.jm - 1]} ${selected.jy}`,
      numerals
    );
    const enFull = `${GREGORIAN_WEEKDAYS_LONG[selected.weekdayIndex]}, ${selected.gd} ${GREGORIAN_MONTHS_LONG[selected.gm - 1]} ${selected.gy}`;

    const copyBtn = el(
      'button',
      {
        className: 'btn-icon',
        type: 'button',
        title: 'کپی تاریخ',
        attrs: { 'aria-label': 'کپی تاریخ انتخاب‌شده' },
        on: {
          click: async () => {
            const text = `${faFull} (${selected.gy}-${pad2(selected.gm)}-${pad2(selected.gd)})`;
            try {
              await navigator.clipboard.writeText(text);
              const checkSvg = icon('check', 15);
              checkSvg.classList.add('is-icon-morph');
              copyBtn.classList.add('is-copied');
              copyBtn.replaceChildren(checkSvg);
              if (copyFeedbackTimer !== undefined) window.clearTimeout(copyFeedbackTimer);
              copyFeedbackTimer = window.setTimeout(() => {
                copyBtn.classList.remove('is-copied');
                const restore = icon('copy', 15);
                restore.classList.add('is-icon-morph');
                copyBtn.replaceChildren(restore);
              }, 1400);
              showToast('تاریخ کپی شد');
            } catch {
              showToast('کپی تاریخ ممکن نشد', 'error');
            }
          },
        },
      },
      icon('copy', 15)
    );

    const detail = el(
      'div',
      { className: 'cal-detail' },
      el(
        'div',
        { className: 'cal-detail-head' },
        el(
          'div',
          undefined,
          el('div', { className: 'cal-detail-fa', text: faFull }),
          el('div', { className: 'cal-detail-en', text: enFull })
        ),
        copyBtn
      )
    );

    if (selEvents.length > 0) {
      const list = el('ul', { className: 'cal-events-list' });
      for (const ev of selEvents) {
        list.appendChild(
          el(
            'li',
            { className: ev.holiday ? 'cal-event-item is-holiday' : 'cal-event-item' },
            el('span', { className: 'cal-event-bullet', attrs: { 'aria-hidden': 'true' } }),
            el('span', { text: ev.holiday ? `${ev.title} (تعطیل رسمی)` : ev.title })
          )
        );
      }
      detail.appendChild(list);
    } else {
      detail.appendChild(
        el('div', { className: 'cal-note', text: 'مناسبت رسمی ثبت نشده است.' })
      );
    }

    if (hasUncoveredLunarYear(cells)) {
      detail.appendChild(
        el('div', {
          className: 'cal-note',
          text: formatDigits(
            'تعطیلات رسمی قمری به‌صورت آفلاین برای سال‌های ۱۴۰۴ تا ۱۴۰۶ ثبت شده است.',
            numerals
          ),
        })
      );
    }

    popoverEl.append(topRow, navRow, weekdaysRow, grid, detail, buildConverterSection());

    if (prevFocusKey) {
      const target = popoverEl.querySelector<HTMLElement>(`[data-focus-key="${prevFocusKey}"]`);
      if (target && !(target as HTMLButtonElement).disabled) {
        target.focus();
      }
    }
  }

  popoverEl.addEventListener('toggle', () => {
    const open = popoverEl.matches(':popover-open');
    triggerBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      renderPopover();
      triggerPointerStagger(popoverEl, lastOpenInstant);
      const firstControl = popoverEl.querySelector<HTMLElement>('[data-focus-key="cal-prev"]');
      firstControl?.focus();
    } else {
      popoverEl.classList.remove('has-stagger');
    }
  });

  triggerBtn.addEventListener('click', () => {
    lastOpenInstant = false;
    applyInstantMode(popoverEl, false);
    popoverEl.togglePopover();
  });

  store.subscribe((_, changed) => {
    if (changed === 'settings' || changed === 'all') {
      renderTrigger();
      if (popoverEl.matches(':popover-open')) {
        renderPopover();
      }
    }
  });

  renderTrigger();

  return {
    toggle(instant = false) {
      lastOpenInstant = instant;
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
