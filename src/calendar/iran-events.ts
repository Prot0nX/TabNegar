export interface IranEvent {
  title: string;
  holiday: boolean;
  kind: 'solar' | 'lunar' | 'cultural';
}

export const LUNAR_COVERAGE_YEARS = { min: 1404, max: 1406 } as const;

// Compact tuple tables keep bundle size minimal while preserving exact Persian titles
const FIXED_SOLAR: ReadonlyArray<[number, number, string, 0 | 1]> = [
  [1, 1, 'آغاز نوروز', 1],
  [1, 2, 'عید نوروز', 1],
  [1, 3, 'عید نوروز', 1],
  [1, 4, 'عید نوروز', 1],
  [1, 12, 'روز جمهوری اسلامی ایران', 1],
  [1, 13, 'روز طبیعت (سیزده‌به‌در)', 1],
  [2, 1, 'روز بزرگداشت سعدی', 0],
  [2, 25, 'روز بزرگداشت فردوسی', 0],
  [2, 28, 'روز بزرگداشت حکیم عمر خیام', 0],
  [3, 14, 'رحلت امام خمینی (ره)', 1],
  [3, 15, 'قیام ۱۵ خرداد', 1],
  [4, 13, 'جشن تیرگان', 0],
  [7, 16, 'جشن مهرگان', 0],
  [7, 20, 'روز بزرگداشت حافظ', 0],
  [9, 30, 'شب یلدا (چله)', 0],
  [11, 10, 'جشن سده', 0],
  [11, 22, 'پیروزی انقلاب اسلامی ایران', 1],
  [11, 29, 'جشن سپندارمذگان', 0],
  [12, 29, 'روز ملی شدن صنعت نفت ایران', 1],
];

const LUNAR_TITLES = [
  'شهادت حضرت علی (ع)',                                    // 0
  'عید سعید فطر',                                           // 1
  'تعطیل به مناسبت عید سعید فطر',                           // 2
  'شهادت امام جعفر صادق (ع)',                               // 3
  'عید سعید قربان',                                         // 4
  'عید سعید غدیر خم',                                       // 5
  'تاسوعای حسینی',                                          // 6
  'عاشورای حسینی',                                          // 7
  'اربعین حسینی',                                           // 8
  'رحلت رسول اکرم (ص) و شهادت امام حسن مجتبی (ع)',          // 9
  'شهادت امام رضا (ع)',                                     // 10
  'شهادت امام حسن عسکری (ع)',                               // 11
  'میلاد رسول اکرم (ص) و امام جعفر صادق (ع)',               // 12
  'شهادت حضرت فاطمه زهرا (س)',                              // 13
  'ولادت امام علی (ع) و روز پدر',                           // 14
  'مبعث رسول اکرم (ص)',                                     // 15
  'ولادت حضرت قائم (عج) و نیمه شعبان',                      // 16
] as const;

// Verified official Iranian public lunar holidays (1404–1406) as [month, day, titleIndex]
const LUNAR_BY_YEAR: Readonly<Record<number, ReadonlyArray<[number, number, number]>>> = {
  1404: [
    [1, 2, 0], [1, 11, 1], [1, 12, 2], [2, 4, 3], [3, 16, 4], [3, 24, 5],
    [4, 14, 6], [4, 15, 7], [5, 23, 8], [5, 31, 9], [6, 2, 10], [6, 10, 11],
    [6, 19, 12], [9, 3, 13], [10, 13, 14], [10, 27, 15], [11, 15, 16], [12, 20, 0],
  ],
  1405: [
    [1, 1, 1], [1, 2, 2], [1, 25, 3], [3, 6, 4], [3, 14, 5], [4, 3, 6],
    [4, 4, 7], [5, 13, 8], [5, 21, 9], [5, 22, 10], [5, 30, 11], [6, 8, 12],
    [8, 22, 13], [10, 2, 14], [10, 16, 15], [11, 4, 16], [12, 9, 0], [12, 19, 1], [12, 20, 2],
  ],
  1406: [
    [1, 14, 3], [2, 27, 4], [3, 4, 5], [3, 24, 6], [3, 25, 7], [5, 3, 8],
    [5, 11, 9], [5, 12, 10], [5, 20, 11], [5, 29, 12], [8, 11, 13], [9, 21, 14],
    [10, 5, 15], [10, 23, 16], [11, 28, 0], [12, 8, 1], [12, 9, 2],
  ],
};

export function isLunarYearCovered(jy: number): boolean {
  return jy >= LUNAR_COVERAGE_YEARS.min && jy <= LUNAR_COVERAGE_YEARS.max;
}

export function hasUncoveredLunarYear(
  cells: ReadonlyArray<{ jy: number; inCurrentMonth: boolean }>
): boolean {
  return cells.some((c) => c.inCurrentMonth && !isLunarYearCovered(c.jy));
}

export function getIranEvents(jy: number, jm: number, jd: number): IranEvent[] {
  const out: IranEvent[] = [];
  for (const [m, d, title, hol] of FIXED_SOLAR) {
    if (m === jm && d === jd) {
      out.push({ title, holiday: hol === 1, kind: hol === 1 ? 'solar' : 'cultural' });
    }
  }
  const lunarList = LUNAR_BY_YEAR[jy];
  if (lunarList) {
    for (const [m, d, titleIdx] of lunarList) {
      if (m === jm && d === jd) {
        const title = LUNAR_TITLES[titleIdx];
        if (title) out.push({ title, holiday: true, kind: 'lunar' });
      }
    }
  }
  return out;
}

export function isOfficialHoliday(
  jy: number,
  jm: number,
  jd: number,
  weekdayIndex: number
): boolean {
  if (weekdayIndex === 6) return true;
  return getIranEvents(jy, jm, jd).some((e) => e.holiday);
}
