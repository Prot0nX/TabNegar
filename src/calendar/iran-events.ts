export interface IranEvent {
  title: string;
  holiday: boolean;
  kind: 'solar' | 'lunar' | 'cultural';
}

export const LUNAR_COVERAGE_YEARS = { min: 1404, max: 1406 } as const;

type EventMap = Record<string, IranEvent[]>;

const FIXED_SOLAR_EVENTS: EventMap = {
  '1-1': [{ title: 'آغاز نوروز', holiday: true, kind: 'solar' }],
  '1-2': [{ title: 'عید نوروز', holiday: true, kind: 'solar' }],
  '1-3': [{ title: 'عید نوروز', holiday: true, kind: 'solar' }],
  '1-4': [{ title: 'عید نوروز', holiday: true, kind: 'solar' }],
  '1-12': [{ title: 'روز جمهوری اسلامی ایران', holiday: true, kind: 'solar' }],
  '1-13': [{ title: 'روز طبیعت (سیزده‌به‌در)', holiday: true, kind: 'solar' }],
  '2-1': [{ title: 'روز بزرگداشت سعدی', holiday: false, kind: 'cultural' }],
  '2-25': [{ title: 'روز بزرگداشت فردوسی', holiday: false, kind: 'cultural' }],
  '2-28': [{ title: 'روز بزرگداشت حکیم عمر خیام', holiday: false, kind: 'cultural' }],
  '3-14': [{ title: 'رحلت امام خمینی (ره)', holiday: true, kind: 'solar' }],
  '3-15': [{ title: 'قیام ۱۵ خرداد', holiday: true, kind: 'solar' }],
  '4-13': [{ title: 'جشن تیرگان', holiday: false, kind: 'cultural' }],
  '7-16': [{ title: 'جشن مهرگان', holiday: false, kind: 'cultural' }],
  '7-20': [{ title: 'روز بزرگداشت حافظ', holiday: false, kind: 'cultural' }],
  '9-30': [{ title: 'شب یلدا (چله)', holiday: false, kind: 'cultural' }],
  '11-10': [{ title: 'جشن سده', holiday: false, kind: 'cultural' }],
  '11-22': [{ title: 'پیروزی انقلاب اسلامی ایران', holiday: true, kind: 'solar' }],
  '11-29': [{ title: 'جشن سپندارمذگان', holiday: false, kind: 'cultural' }],
  '12-29': [{ title: 'روز ملی شدن صنعت نفت ایران', holiday: true, kind: 'solar' }],
};

// Verified official Iranian public lunar holidays (Council for Public Culture / Geophysics Institute)
const LUNAR_HOLIDAYS_BY_YEAR: Record<number, EventMap> = {
  1404: {
    '1-2': [{ title: 'شهادت حضرت علی (ع)', holiday: true, kind: 'lunar' }],
    '1-11': [{ title: 'عید سعید فطر', holiday: true, kind: 'lunar' }],
    '1-12': [{ title: 'تعطیل به مناسبت عید سعید فطر', holiday: true, kind: 'lunar' }],
    '2-4': [{ title: 'شهادت امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '3-16': [{ title: 'عید سعید قربان', holiday: true, kind: 'lunar' }],
    '3-24': [{ title: 'عید سعید غدیر خم', holiday: true, kind: 'lunar' }],
    '4-14': [{ title: 'تاسوعای حسینی', holiday: true, kind: 'lunar' }],
    '4-15': [{ title: 'عاشورای حسینی', holiday: true, kind: 'lunar' }],
    '5-23': [{ title: 'اربعین حسینی', holiday: true, kind: 'lunar' }],
    '5-31': [{ title: 'رحلت رسول اکرم (ص) و شهادت امام حسن مجتبی (ع)', holiday: true, kind: 'lunar' }],
    '6-2': [{ title: 'شهادت امام رضا (ع)', holiday: true, kind: 'lunar' }],
    '6-10': [{ title: 'شهادت امام حسن عسکری (ع)', holiday: true, kind: 'lunar' }],
    '6-19': [{ title: 'میلاد رسول اکرم (ص) و امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '9-3': [{ title: 'شهادت حضرت فاطمه زهرا (س)', holiday: true, kind: 'lunar' }],
    '10-13': [{ title: 'ولادت امام علی (ع) و روز پدر', holiday: true, kind: 'lunar' }],
    '10-27': [{ title: 'مبعث رسول اکرم (ص)', holiday: true, kind: 'lunar' }],
    '11-15': [{ title: 'ولادت حضرت قائم (عج) و نیمه شعبان', holiday: true, kind: 'lunar' }],
    '12-20': [{ title: 'شهادت حضرت علی (ع)', holiday: true, kind: 'lunar' }],
  },
  1405: {
    '1-1': [{ title: 'عید سعید فطر', holiday: true, kind: 'lunar' }],
    '1-2': [{ title: 'تعطیل به مناسبت عید سعید فطر', holiday: true, kind: 'lunar' }],
    '1-25': [{ title: 'شهادت امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '3-6': [{ title: 'عید سعید قربان', holiday: true, kind: 'lunar' }],
    '3-14': [{ title: 'عید سعید غدیر خم', holiday: true, kind: 'lunar' }],
    '4-3': [{ title: 'تاسوعای حسینی', holiday: true, kind: 'lunar' }],
    '4-4': [{ title: 'عاشورای حسینی', holiday: true, kind: 'lunar' }],
    '5-13': [{ title: 'اربعین حسینی', holiday: true, kind: 'lunar' }],
    '5-21': [{ title: 'رحلت رسول اکرم (ص) و شهادت امام حسن مجتبی (ع)', holiday: true, kind: 'lunar' }],
    '5-22': [{ title: 'شهادت امام رضا (ع)', holiday: true, kind: 'lunar' }],
    '5-30': [{ title: 'شهادت امام حسن عسکری (ع)', holiday: true, kind: 'lunar' }],
    '6-8': [{ title: 'میلاد رسول اکرم (ص) و امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '8-22': [{ title: 'شهادت حضرت فاطمه زهرا (س)', holiday: true, kind: 'lunar' }],
    '10-2': [{ title: 'ولادت امام علی (ع) و روز پدر', holiday: true, kind: 'lunar' }],
    '10-16': [{ title: 'مبعث رسول اکرم (ص)', holiday: true, kind: 'lunar' }],
    '11-4': [{ title: 'ولادت حضرت قائم (عج) و نیمه شعبان', holiday: true, kind: 'lunar' }],
    '12-9': [{ title: 'شهادت حضرت علی (ع)', holiday: true, kind: 'lunar' }],
    '12-19': [{ title: 'عید سعید فطر', holiday: true, kind: 'lunar' }],
    '12-20': [{ title: 'تعطیل به مناسبت عید سعید فطر', holiday: true, kind: 'lunar' }],
  },
  1406: {
    '1-14': [{ title: 'شهادت امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '2-27': [{ title: 'عید سعید قربان', holiday: true, kind: 'lunar' }],
    '3-4': [{ title: 'عید سعید غدیر خم', holiday: true, kind: 'lunar' }],
    '3-24': [{ title: 'تاسوعای حسینی', holiday: true, kind: 'lunar' }],
    '3-25': [{ title: 'عاشورای حسینی', holiday: true, kind: 'lunar' }],
    '5-2': [{ title: 'اربعین حسینی', holiday: true, kind: 'lunar' }],
    '5-11': [{ title: 'رحلت رسول اکرم (ص) و شهادت امام حسن مجتبی (ع)', holiday: true, kind: 'lunar' }],
    '5-12': [{ title: 'شهادت امام رضا (ع)', holiday: true, kind: 'lunar' }],
    '5-20': [{ title: 'شهادت امام حسن عسکری (ع)', holiday: true, kind: 'lunar' }],
    '5-29': [{ title: 'میلاد رسول اکرم (ص) و امام جعفر صادق (ع)', holiday: true, kind: 'lunar' }],
    '8-11': [{ title: 'شهادت حضرت فاطمه زهرا (س)', holiday: true, kind: 'lunar' }],
    '9-21': [{ title: 'ولادت امام علی (ع) و روز پدر', holiday: true, kind: 'lunar' }],
    '10-5': [{ title: 'مبعث رسول اکرم (ص)', holiday: true, kind: 'lunar' }],
    '10-23': [{ title: 'ولادت حضرت قائم (عج) و نیمه شعبان', holiday: true, kind: 'lunar' }],
    '11-28': [{ title: 'شهادت حضرت علی (ع)', holiday: true, kind: 'lunar' }],
    '12-8': [{ title: 'عید سعید فطر', holiday: true, kind: 'lunar' }],
    '12-9': [{ title: 'تعطیل به مناسبت عید سعید فطر', holiday: true, kind: 'lunar' }],
  },
};

export function isLunarYearCovered(jy: number): boolean {
  return jy >= LUNAR_COVERAGE_YEARS.min && jy <= LUNAR_COVERAGE_YEARS.max;
}

export function getIranEvents(jy: number, jm: number, jd: number): IranEvent[] {
  const key = `${jm}-${jd}`;
  const fixed = FIXED_SOLAR_EVENTS[key] ?? [];
  const lunar = LUNAR_HOLIDAYS_BY_YEAR[jy]?.[key] ?? [];
  return [...fixed, ...lunar];
}

export function isOfficialHoliday(
  jy: number,
  jm: number,
  jd: number,
  weekdayIndex: number
): boolean {
  if (weekdayIndex === 6) return true; // Friday
  return getIranEvents(jy, jm, jd).some((e) => e.holiday);
}
