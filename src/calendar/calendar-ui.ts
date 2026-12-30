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
  anchorPopoverToTrigger,
  applyInstantMode,
  attachSegmentedPill,
  clear,
  clearInstantAfterFrame,
  el,
  triggerPointerStagger,
} from '../core/dom';
import { icon } from '../core/icons';
import { formatDigits, pad2, toLatinDigits } from '../core/numerals';
import { MAX_CALENDAR_EVENTS, MAX_CALENDAR_EVENT_LENGTH } from '../core/sanitize';
import type { Store } from '../core/store';
import { showToast } from '../core/toast';
import type { CalendarViewMode, PersonalCalendarEvent } from '../core/types';

function jalaliKey(jy: number, jm: number, jd: number): string {
  return `${jy}-${pad2(jm)}-${pad2(jd)}`;
}

export function resolveCalendarGridNextIndex(
  currentIndex: number,
  key: string,
  isRtl: boolean,
  totalCells = 42
): number | null {
  if (currentIndex < 0 || currentIndex >= totalCells) return null;
  const rowStart = Math.floor(currentIndex / 7) * 7;
  if (key === 'Home') return rowStart;
  if (key === 'End') return Math.min(totalCells - 1, rowStart + 6);
  if (key === 'ArrowUp') return Math.max(0, currentIndex - 7);
  if (key === 'ArrowDown') return Math.min(totalCells - 1, currentIndex + 7);
  if (key === 'ArrowLeft') {
    return isRtl
      ? Math.min(totalCells - 1, currentIndex + 1)
      : Math.max(0, currentIndex - 1);
  }
  if (key === 'ArrowRight') {
    return isRtl
      ? Math.max(0, currentIndex - 1)
      : Math.min(totalCells - 1, currentIndex + 1);
  }
  return null;
}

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
    const { settings, calendarEvents } = store.getState();
    const { numerals } = settings;
    const t = getTodayFresh();
    const weekday = PERSIAN_WEEKDAYS_LONG[t.weekdayIndex] ?? '';
    const monthName = PERSIAN_MONTHS[t.jm - 1] ?? '';
    const faDate = formatDigits(`${weekday} ${t.jd} ${monthName} ${t.jy}`, numerals);
    const enDate = `${GREGORIAN_MONTHS_SHORT[t.gm - 1] ?? ''} ${t.gd}`;
    const todayKey = jalaliKey(t.jy, t.jm, t.jd);
    const todayPersonal = calendarEvents.filter((ev) => ev.dateKey === todayKey);

    clear(triggerBtn);
    triggerBtn.title =
      todayPersonal.length > 0
        ? `یادآورهای امروز: ${todayPersonal.map((e) => e.title).join(' · ')}`
        : 'تقویم شمسی و میلادی (میانبر C)';

    triggerBtn.append(
      icon('calendar', 16),
      el('span', { text: faDate }),
      el('span', { className: 'chip-sep', text: '·', attrs: { 'aria-hidden': 'true' } }),
      el('span', { className: 'chip-meta', dir: 'ltr', text: enDate })
    );
    if (todayPersonal.length > 0) {
      triggerBtn.appendChild(
        el('span', {
          className: 'chip-badge',
          text: formatDigits(todayPersonal.length, numerals),
          attrs: { 'aria-label': `${todayPersonal.length} یادآور امروز` },
        })
      );
    }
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

    const personalByDay = new Map<string, PersonalCalendarEvent[]>();
    for (const ev of store.getState().calendarEvents) {
      const bucket = personalByDay.get(ev.dateKey);
      if (bucket) bucket.push(ev);
      else personalByDay.set(ev.dateKey, [ev]);
    }

    for (let cellIndex = 0; cellIndex < cells.length; cellIndex++) {
      const cell = cells[cellIndex]!;
      const isToday = cell.jy === t.jy && cell.jm === t.jm && cell.jd === t.jd;
      const isSelected = cell.jy === selected.jy && cell.jm === selected.jm && cell.jd === selected.jd;
      const events = getIranEvents(cell.jy, cell.jm, cell.jd);
      const personal = personalByDay.get(jalaliKey(cell.jy, cell.jm, cell.jd)) ?? [];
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

      const dotsWrap =
        events.length > 0 || personal.length > 0
          ? el(
              'span',
              { className: 'cal-dots', attrs: { 'aria-hidden': 'true' } },
              events.length > 0 ? el('span', { className: 'cal-dot' }) : null,
              personal.length > 0 ? el('span', { className: 'cal-dot cal-dot-personal' }) : null
            )
          : null;

      const btn = el(
        'button',
        {
          className: classes.join(' '),
          type: 'button',
          dataset: {
            focusKey: `day-${cell.jy}-${cell.jm}-${cell.jd}`,
            cellIndex: String(cellIndex),
          },
          attrs: {
            'aria-label': formatDigits(
              `${PERSIAN_WEEKDAYS_LONG[cell.weekdayIndex]} ${cell.jd} ${PERSIAN_MONTHS[cell.jm - 1]} ${cell.jy}`,
              numerals
            ),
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
            keydown: (ev) => {
              const nextIndex = resolveCalendarGridNextIndex(
                cellIndex,
                ev.key,
                mode === 'jalali',
                cells.length
              );
              if (nextIndex === null) return;
              ev.preventDefault();
              const nextBtn = grid.querySelector<HTMLButtonElement>(
                `[data-cell-index="${nextIndex}"]`
              );
              nextBtn?.focus();
            },
          },
        },
        el('span', { className: 'cal-day-main', text: mainNum }),
        el('span', { className: 'cal-day-sub', text: subNum }),
        dotsWrap
      );

      grid.appendChild(btn);
    }

    // Selected day detail panel
    const selKey = jalaliKey(selected.jy, selected.jm, selected.jd);
    const selEvents = getIranEvents(selected.jy, selected.jm, selected.jd);
    const selPersonal = personalByDay.get(selKey) ?? [];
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
    } else if (selPersonal.length === 0) {
      detail.appendChild(
        el('div', { className: 'cal-note', text: 'مناسبت رسمی ثبت نشده است.' })
      );
    }

    // Personal reminders for selected day
    if (selPersonal.length > 0) {
      const pList = el('ul', { className: 'cal-events-list' });
      for (const pev of selPersonal) {
        pList.appendChild(
          el(
            'li',
            { className: 'cal-event-item is-personal' },
            el('span', { className: 'cal-event-bullet', attrs: { 'aria-hidden': 'true' } }),
            el('span', { className: 'cal-personal-text', text: pev.title }),
            el(
              'button',
              {
                className: 'btn-icon cal-del-ev',
                type: 'button',
                attrs: { 'aria-label': `حذف یادآور «${pev.title}»` },
                on: {
                  click: async () => {
                    const previous = store.getState().calendarEvents;
                    const next = previous.filter((x) => x.id !== pev.id);
                    const ok = await store.setCalendarEvents(next);
                    if (ok) {
                      showToast('یادآور حذف شد', 'default', {
                        action: {
                          label: 'بازگردانی',
                          onClick: () => {
                            void store.setCalendarEvents(previous);
                          },
                        },
                      });
                    }
                  },
                },
              },
              icon('x', 13)
            )
          )
        );
      }
      detail.appendChild(pList);
    }

    const reminderInput = el('input', {
      className: 'field-input cal-reminder-input',
      type: 'text',
      placeholder: 'یادآور جدید برای این روز…',
      dataset: { focusKey: 'cal-reminder-input' },
      attrs: { maxlength: MAX_CALENDAR_EVENT_LENGTH, 'aria-label': 'یادآور شخصی برای روز انتخاب‌شده' },
    });

    const reminderForm = el(
      'form',
      {
        className: 'cal-reminder-form',
        on: {
          submit: async (ev) => {
            ev.preventDefault();
            const title = reminderInput.value.trim().slice(0, MAX_CALENDAR_EVENT_LENGTH);
            if (!title) return;
            const current = store.getState().calendarEvents;
            if (current.length >= MAX_CALENDAR_EVENTS) {
              showToast(`حداکثر ${formatDigits(MAX_CALENDAR_EVENTS, numerals)} یادآور قابل ثبت است.`, 'error');
              return;
            }
            const next: PersonalCalendarEvent[] = [
              ...current,
              {
                id: `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
                dateKey: selKey,
                title,
              },
            ];
            const ok = await store.setCalendarEvents(next);
            if (ok) {
              showToast('یادآور در تقویم ثبت شد');
              renderPopover('cal-reminder-input');
            }
          },
        },
      },
      reminderInput,
      el(
        'button',
        {
          className: 'btn-icon cal-reminder-submit',
          type: 'submit',
          title: 'ثبت یادآور',
          attrs: { 'aria-label': 'ثبت یادآور' },
        },
        icon('plus', 15)
      )
    );
    detail.appendChild(reminderForm);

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
      anchorPopoverToTrigger(popoverEl, triggerBtn, 'start');
      triggerPointerStagger(popoverEl, lastOpenInstant);
      clearInstantAfterFrame(popoverEl);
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

  // Auto-refresh date chip across midnight rollover or returning to tab next morning
  let lastRenderedDayKey = jalaliKey(todayJ.jy, todayJ.jm, todayJ.jd);
  let midnightTimer: number | undefined;
  function scheduleMidnightCheck(): void {
    if (midnightTimer !== undefined) window.clearTimeout(midnightTimer);
    const nowDate = new Date();
    const nextMidnight = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() + 1,
      0,
      0,
      2
    );
    midnightTimer = window.setTimeout(() => {
      checkDayRollover();
      scheduleMidnightCheck();
    }, Math.max(1000, nextMidnight.getTime() - nowDate.getTime()));
  }

  function checkDayRollover(): void {
    const fresh = getTodayFresh();
    const freshKey = jalaliKey(fresh.jy, fresh.jm, fresh.jd);
    if (freshKey !== lastRenderedDayKey) {
      lastRenderedDayKey = freshKey;
      renderTrigger();
      if (popoverEl.matches(':popover-open')) renderPopover();
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkDayRollover();
  });
  scheduleMidnightCheck();

  store.subscribe((_, changed) => {
    if (changed === 'settings' || changed === 'calendarEvents' || changed === 'all') {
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
