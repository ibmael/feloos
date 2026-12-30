import type { Lang } from '../i18n';

const AR_MONTHS = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];
const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const AR_MONTHS_SHORT = AR_MONTHS;
const EN_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

export function monthKey(d: Date | string): string {
  const date = typeof d === 'string' ? fromISO(d) : d;
  return `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}`;
}

export function monthLabel(key: string, lang: Lang, short = false): string {
  const [y, m] = key.split('-').map(Number);
  const names = lang === 'ar' ? AR_MONTHS : short ? EN_MONTHS_SHORT : EN_MONTHS;
  return `${names[(m ?? 1) - 1]} ${y}`;
}

export function monthShort(key: string, lang: Lang): { month: string; year: string } {
  const [y, m] = key.split('-').map(Number);
  const names = lang === 'ar' ? AR_MONTHS_SHORT : EN_MONTHS_SHORT;
  return { month: names[(m ?? 1) - 1], year: String(y) };
}

export function monthName(key: string, lang: Lang): string {
  const [, m] = key.split('-').map(Number);
  const names = lang === 'ar' ? AR_MONTHS : EN_MONTHS;
  return names[(m ?? 1) - 1];
}

export function lastMonths(count: number, from = new Date()): string[] {
  const out: string[] = [];
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  for (let i = 0; i < count; i += 1) {
    out.push(monthKey(cursor));
    cursor.setMonth(cursor.getMonth() - 1);
  }
  return out;
}

export function dayLabel(iso: string, lang: Lang, today = new Date()): string {
  const date = fromISO(iso);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (sameDay(date, today)) return lang === 'ar' ? 'النهاردة' : 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  if (sameDay(date, yesterday)) return lang === 'ar' ? 'امبارح' : 'Yesterday';
  const day = (lang === 'ar' ? AR_DAYS : EN_DAYS)[date.getDay()];
  return `${day} ${date.getDate()}`;
}

/** The weekday under a narrow column. In Arabic the article goes: cut to three letters it makes Sunday and Wednesday look the same. */
export function weekdayShort(iso: string, lang: Lang): string {
  const day = fromISO(iso).getDay();
  return lang === 'ar' ? AR_DAYS[day].slice(2) : EN_DAYS[day].slice(0, 3);
}

/** In how many days, as people say it. */
export function inDays(days: number, lang: Lang): string {
  if (days <= 0) return lang === 'ar' ? 'النهاردة' : 'today';
  if (days === 1) return lang === 'ar' ? 'بكرة' : 'tomorrow';
  if (lang === 'en') return `in ${days} days`;
  if (days === 2) return 'بعد يومين';
  return `بعد ${days} ${days % 100 >= 3 && days % 100 <= 10 ? 'أيام' : 'يوم'}`;
}

/** A stored 24-hour time as people say it: 20:00 is 8:00 PM. */
export function timeLabel(time: string, lang: Lang): string {
  const [hours, minutes] = time.split(':').map(Number);
  const half = hours < 12 ? (lang === 'ar' ? 'ص' : 'AM') : lang === 'ar' ? 'م' : 'PM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${half}`;
}

/** How long ago, in days, as people say it. */
export function daysAgo(days: number, lang: Lang): string {
  if (days <= 0) return lang === 'ar' ? 'النهاردة' : 'today';
  if (days === 1) return lang === 'ar' ? 'امبارح' : 'yesterday';
  if (lang === 'en') return `${days} days ago`;
  if (days === 2) return 'من يومين';
  return `من ${days} ${days % 100 >= 3 && days % 100 <= 10 ? 'أيام' : 'يوم'}`;
}

/** The day and its month, for a date that can be far from today. */
export function dayMonth(iso: string, lang: Lang): string {
  return `${fromISO(iso).getDate()} ${monthName(monthKey(iso), lang)}`;
}

export function shortDate(iso: string): string {
  const d = fromISO(iso);
  return `${`${d.getDate()}`.padStart(2, '0')}/${`${d.getMonth() + 1}`.padStart(2, '0')}`;
}

export interface Range {
  start: Date;
  end: Date;
}

/** Saturday-first week, as used in Egypt and the Gulf. */
export function startOfWeek(d: Date): Date {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = date.getDay();
  const diff = (day + 1) % 7;
  date.setDate(date.getDate() - diff);
  return date;
}

export function weekRange(d: Date): Range {
  const start = startOfWeek(d);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  return { start, end };
}

export function monthRange(key: string): Range {
  const [y, m] = key.split('-').map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0) };
}

/**
 * Two periods held to the same number of days: a period still going is cut at today, and
 * the one before it at the same point. Two finished ones stay whole.
 */
export function sameDays(range: Range, previous: Range, now = new Date()): { range: Range; previous: Range } {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (range.end <= today || range.start > today) return { range, previous };
  const end = new Date(previous.start);
  end.setDate(end.getDate() + daysBetween(range.start, today));
  return { range: { start: range.start, end: today }, previous: { start: previous.start, end: end < previous.end ? end : previous.end } };
}

export function inRange(iso: string, range: Range): boolean {
  const d = fromISO(iso);
  return d >= new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate()) &&
    d <= new Date(range.end.getFullYear(), range.end.getMonth(), range.end.getDate());
}

export function daysBetween(a: Date, b: Date): number {
  const ms = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() -
    new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  return Math.round(ms / 86400000);
}

export function daysInMonth(key: string): number {
  const { end } = monthRange(key);
  return end.getDate();
}
