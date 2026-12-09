/**
 * Fixed (solar) Iranian public holidays, used as a guaranteed offline baseline
 * in addition to the live holidayapi.ir feed. Lunar holidays (Ramadan, Eid,
 * Ashura, ...) are only available through the remote feed because they shift
 * every year.
 */
const FIXED: { month: number; day: number; title: string; religious?: boolean }[] = [
  { month: 1, day: 1, title: 'جشن نوروز' },
  { month: 1, day: 2, title: 'عید نوروز' },
  { month: 1, day: 3, title: 'عید نوروز' },
  { month: 1, day: 4, title: 'عید نوروز' },
  { month: 1, day: 12, title: 'روز جمهوری اسلامی' },
  { month: 1, day: 13, title: 'روز طبیعت (سیزده‌بدر)' },
  { month: 3, day: 14, title: 'رحلت امام خمینی' },
  { month: 3, day: 15, title: 'قیام ۱۵ خرداد' },
  { month: 11, day: 22, title: 'پیروزی انقلاب اسلامی' },
  { month: 12, day: 29, title: 'روز ملی شدن صنعت نفت ایران' },
];

export function fixedHolidaysForMonth(jy: number, jm: number) {
  return FIXED.filter((item) => item.month === jm).map((item) => ({
    jalaliDate: `${jy}-${String(jm).padStart(2, '0')}-${String(item.day).padStart(2, '0')}`,
    title: item.title,
    isHoliday: true,
    isReligious: item.religious ?? false,
    additionalDescription: null as string | null,
  }));
}
