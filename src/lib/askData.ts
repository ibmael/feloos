import type { AppState } from '../types';
import type { Lang, T, TKey } from '../i18n';
import { detectCategory } from './categories';
import { byCategory, spendTotal, topPlaces } from './selectors';
import { monthKey, monthRange, sameDays, weekRange, isoDate, type Range } from './dates';
import type { CurrencyCode } from './money';

export interface AskRow {
  label: string;
  value: string;
  meta?: string;
}

export interface AskAnswer {
  headline: string;
  detail?: string;
  rows?: AskRow[];
}

interface AskInput {
  state: AppState;
  question: string;
  lang: Lang;
  t: T;
  money: (value: number, currency?: CurrencyCode) => string;
}

type PeriodId = 'thisMonth' | 'lastMonth' | 'thisWeek' | 'lastWeek' | 'today' | 'yesterday' | 'thisYear';

function detectPeriod(text: string): PeriodId {
  const lower = text.toLowerCase();
  if (/last month|الشهر اللي فات|الشهر الماضي|شهر فات/.test(lower)) return 'lastMonth';
  if (/this week|الأسبوع ده|الاسبوع ده|هذا الأسبوع/.test(lower)) return 'thisWeek';
  if (/last week|الأسبوع اللي فات|الاسبوع اللي فات|الأسبوع الماضي/.test(lower)) return 'lastWeek';
  if (/yesterday|امبارح|أمس/.test(lower)) return 'yesterday';
  if (/today|النهاردة|اليوم/.test(lower)) return 'today';
  if (/this year|السنة دي|هذه السنة/.test(lower)) return 'thisYear';
  return 'thisMonth';
}

function rangeFor(period: PeriodId): { range: Range; previous: Range; label: string } {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (period) {
    case 'lastMonth': {
      const key = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      const prev = monthKey(new Date(now.getFullYear(), now.getMonth() - 2, 1));
      return { range: monthRange(key), previous: monthRange(prev), label: 'lastMonth' };
    }
    case 'thisWeek':
    case 'lastWeek': {
      const anchor = period === 'lastWeek' ? new Date(day.getFullYear(), day.getMonth(), day.getDate() - 7) : day;
      const current = weekRange(anchor);
      const previous = weekRange(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 7));
      return { range: current, previous, label: period };
    }
    case 'today':
    case 'yesterday': {
      const anchor = period === 'yesterday' ? new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1) : day;
      const previous = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 1);
      return {
        range: { start: anchor, end: anchor },
        previous: { start: previous, end: previous },
        label: period,
      };
    }
    case 'thisYear': {
      const start = new Date(now.getFullYear(), 0, 1);
      const prevStart = new Date(now.getFullYear() - 1, 0, 1);
      return {
        range: { start, end: day },
        previous: { start: prevStart, end: new Date(now.getFullYear() - 1, now.getMonth(), now.getDate()) },
        label: 'thisYear',
      };
    }
    default: {
      const key = monthKey(day);
      const prev = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
      return { range: monthRange(key), previous: monthRange(prev), label: 'thisMonth' };
    }
  }
}

function periodLabel(period: string, lang: Lang): string {
  const map: Record<string, { en: string; ar: string }> = {
    thisMonth: { en: 'this month', ar: 'الشهر ده' },
    lastMonth: { en: 'last month', ar: 'الشهر اللي فات' },
    thisWeek: { en: 'this week', ar: 'الأسبوع ده' },
    lastWeek: { en: 'last week', ar: 'الأسبوع اللي فات' },
    today: { en: 'today', ar: 'النهاردة' },
    yesterday: { en: 'yesterday', ar: 'امبارح' },
    thisYear: { en: 'this year', ar: 'السنة دي' },
  };
  return (lang === 'ar' ? map[period]?.ar : map[period]?.en) ?? period;
}

function periodWord(period: string, lang: Lang): string {
  const map: Record<string, { en: string; ar: string }> = {
    thisMonth: { en: 'month', ar: 'شهر' },
    lastMonth: { en: 'month', ar: 'شهر' },
    thisWeek: { en: 'week', ar: 'أسبوع' },
    lastWeek: { en: 'week', ar: 'أسبوع' },
    today: { en: 'day', ar: 'يوم' },
    yesterday: { en: 'day', ar: 'يوم' },
    thisYear: { en: 'year', ar: 'سنة' },
  };
  return (lang === 'ar' ? map[period]?.ar : map[period]?.en) ?? period;
}

/** Answer a natural-language question about the user's own transactions. */
export function askData({ state, question, lang, t, money }: AskInput): AskAnswer | null {
  const text = question.trim();
  if (!text) return null;

  const period = detectPeriod(text);
  const asked = rangeFor(period);
  const { label } = asked;
  // Half a month is held against half of the one before, not against all of it.
  const { range, previous } = sameDays(asked.range, asked.previous);
  const when = periodLabel(label, lang);
  const periodWordText = periodWord(label, lang);
  const lower = text.toLowerCase();

  const wantsPlaces = /where|place|places|merchant|فين|مكان|أماكن|اماكن|أكتر مكان/.test(lower);
  const wantsBiggest = /biggest|largest|most|أكبر|اكبر|أكتر فئة|اكثر فئة/.test(lower);
  const category = detectCategory(text);

  if (wantsPlaces) {
    const places = topPlaces(state, range, 4);
    if (!places.length) return { headline: t('noPlaces') };
    const total = spendTotal(state, range);
    return {
      headline:
        lang === 'ar'
          ? `أكتر أماكن بتصرف فيها ${when}:`
          : `Where your money went ${when}:`,
      detail: lang === 'ar' ? `إجمالي الصرف ${money(total)}` : `${money(total)} spent in total`,
      rows: places.map((place) => ({
        label: place.merchant,
        value: money(place.amount),
        meta: lang === 'ar' ? `${place.count} عملية` : `${place.count} visits`,
      })),
    };
  }

  if (wantsBiggest && !category) {
    const slices = byCategory(state, range);
    if (!slices.length) return { headline: t('noData') };
    const top = slices[0];
    return {
      headline: t('answerTop', {
        period: when,
        category: t(`cat.${top.category}` as TKey),
        amount: money(top.amount),
      }),
      rows: slices.slice(0, 4).map((slice) => ({
        label: t(`cat.${slice.category}` as TKey),
        value: money(slice.amount),
        meta: `${Math.round(slice.share * 100)}%`,
      })),
    };
  }

  if (category) {
    const slices = byCategory(state, range);
    const slice = slices.find((entry) => entry.category === category);
    const subject = t(`cat.${category}` as TKey);
    if (!slice) {
      return { headline: t('answerNoData', { subject, period: when }) };
    }
    const previousSlice = byCategory(state, previous).find((entry) => entry.category === category);
    let detail: string | undefined;
    if (previousSlice) {
      const change = slice.amount - previousSlice.amount;
      const pct = previousSlice.amount > 0 ? Math.round((change / previousSlice.amount) * 100) : 0;
      detail =
        lang === 'ar'
          ? `${change >= 0 ? 'أعلى' : 'أقل'} بـ ${Math.abs(pct)}% من ${periodWordText} اللي فات`
          : `${Math.abs(pct)}% ${change >= 0 ? 'more' : 'less'} than last ${periodWordText}`;
    }
    return {
      headline: t('answerTotal', { amount: money(slice.amount), subject, period: when }),
      detail: detail ?? t('answerCount', { count: slice.count, subject, period: when }),
    };
  }

  const total = spendTotal(state, range);
  const previousTotal = spendTotal(state, previous);
  if (total === 0 && previousTotal === 0) {
    return { headline: t('answerNoData', { subject: lang === 'ar' ? 'مصاريفك' : 'spending', period: when }) };
  }
  const change = total - previousTotal;
  const pct = previousTotal > 0 ? Math.round((Math.abs(change) / previousTotal) * 100) : 0;
  const slices = byCategory(state, range);
  return {
    headline:
      lang === 'ar'
        ? `صرفت ${money(total)} ${when}.`
        : `You spent ${money(total)} ${when}.`,
    detail:
      previousTotal > 0
        ? lang === 'ar'
          ? `${change >= 0 ? 'أعلى' : 'أقل'} بـ ${pct}% من ${periodWordText} اللي فات (${money(previousTotal)}).`
          : `${pct}% ${change >= 0 ? 'more' : 'less'} than last ${periodWordText} (${money(previousTotal)}).`
        : undefined,
    rows: slices.slice(0, 3).map((slice) => ({
      label: t(`cat.${slice.category}` as TKey),
      value: money(slice.amount),
      meta: `${Math.round(slice.share * 100)}%`,
    })),
  };
}

export function todayIso(): string {
  return isoDate(new Date());
}
