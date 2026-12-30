import type { AppState, Budget, RecurringRule, Txn } from '../types';
import { convert, type CurrencyCode } from './money';
import { occurrence } from './recurring';
import type { CategoryId } from './categories';
import { fromISO, inRange, isoDate, monthKey, monthRange, type Range } from './dates';

export interface Amount {
  amount: number;
  currency: CurrencyCode;
}

export function toBase(state: AppState, value: number, from: CurrencyCode): number {
  return convert(value, from, state.settings.currency);
}

export function txnAmount(state: AppState, txn: Txn): number {
  return toBase(state, txn.amount, txn.currency);
}

export function isPersonal(txn: Txn): boolean { return !txn.pot; }

export function txnsIn(state: AppState, range: Range): Txn[] {
  return state.txns.filter((t) => isPersonal(t) && inRange(t.date, range));
}

export function spendTotal(state: AppState, range: Range): number {
  return txnsIn(state, range)
    .filter((t) => t.kind === 'expense')
    .reduce((sum, t) => sum + txnAmount(state, t), 0);
}

export function withdrawalTotal(state: AppState, range: Range): number {
  return txnsIn(state, range)
    .filter((t) => t.kind === 'withdrawal')
    .reduce((sum, t) => sum + txnAmount(state, t), 0);
}

export interface DayMoney {
  date: string;
  spend: number;
  withdrawal: number;
  today: boolean;
}

export interface DailyMoney {
  today: string;
  spend: number;
  withdrawals: number;
  monthSpend: number;
  daysElapsed: number;
  /** Month spending spread over the days lived so far. */
  perDay: number;
  series: DayMoney[];
}

/**
 * Today's spending and withdrawals kept apart, plus the running daily figure for
 * the month and a short day-by-day strip.
 */
export function dailyMoney(state: AppState, days = 7): DailyMoney {
  const now = new Date();
  const today = isoDate(now);
  const month = monthKey(now);
  const range = monthRange(month);
  const monthSpend = spendTotal(state, range);
  const daysElapsed = Math.max(1, now.getDate());

  const series: DayMoney[] = [];
  for (let back = days - 1; back >= 0; back -= 1) {
    const day = new Date(now);
    day.setDate(now.getDate() - back);
    const key = isoDate(day);
    series.push({
      date: key,
      spend: txnsIn(state, { start: new Date(day), end: new Date(day) })
        .filter((t) => t.kind === 'expense')
        .reduce((sum, t) => sum + txnAmount(state, t), 0),
      withdrawal: txnsIn(state, { start: new Date(day), end: new Date(day) })
        .filter((t) => t.kind === 'withdrawal')
        .reduce((sum, t) => sum + txnAmount(state, t), 0),
      today: key === today,
    });
  }

  return {
    today,
    spend: series[series.length - 1]?.spend ?? 0,
    withdrawals: series[series.length - 1]?.withdrawal ?? 0,
    monthSpend,
    daysElapsed,
    perDay: monthSpend / daysElapsed,
    series,
  };
}

export function incomeTotal(state: AppState, range: Range): number {
  return txnsIn(state, range)
    .filter((t) => t.kind === 'income')
    .reduce((sum, t) => sum + txnAmount(state, t), 0);
}

export interface CategorySlice {
  category: CategoryId;
  amount: number;
  count: number;
  share: number;
}

export function byCategory(state: AppState, range: Range): CategorySlice[] {
  const totals = new Map<CategoryId, { amount: number; count: number }>();
  for (const txn of txnsIn(state, range)) {
    if (txn.kind !== 'expense') continue;
    const current = totals.get(txn.category) ?? { amount: 0, count: 0 };
    totals.set(txn.category, {
      amount: current.amount + txnAmount(state, txn),
      count: current.count + 1,
    });
  }
  const total = [...totals.values()].reduce((sum, v) => sum + v.amount, 0);
  return [...totals.entries()]
    .map(([category, value]) => ({
      category,
      amount: value.amount,
      count: value.count,
      share: total > 0 ? value.amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export interface PlaceSlice {
  merchant: string;
  amount: number;
  count: number;
}

export function topPlaces(state: AppState, range: Range, limit = 4): PlaceSlice[] {
  const totals = new Map<string, { amount: number; count: number }>();
  for (const txn of txnsIn(state, range)) {
    if (txn.kind !== 'expense') continue;
    const place = (txn.merchant || txn.note || '').trim();
    if (!place) continue;
    const current = totals.get(place) ?? { amount: 0, count: 0 };
    totals.set(place, { amount: current.amount + txnAmount(state, txn), count: current.count + 1 });
  }
  return [...totals.entries()]
    .map(([merchant, value]) => ({ merchant, ...value }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

/** Day-by-day totals for the given range, in base currency. */
export function dailySeries(state: AppState, range: Range): { date: string; amount: number }[] {
  const buckets = new Map<string, number>();
  const cursor = new Date(range.start);
  while (cursor <= range.end) {
    const key = `${cursor.getFullYear()}-${`${cursor.getMonth() + 1}`.padStart(2, '0')}-${`${cursor.getDate()}`.padStart(2, '0')}`;
    buckets.set(key, 0);
    cursor.setDate(cursor.getDate() + 1);
  }
  for (const txn of txnsIn(state, range)) {
    if (txn.kind !== 'expense') continue;
    buckets.set(txn.date, (buckets.get(txn.date) ?? 0) + txnAmount(state, txn));
  }
  return [...buckets.entries()].map(([date, amount]) => ({ date, amount }));
}

export interface BudgetUsage {
  budget: Budget;
  /** Limit and spend both converted into the settings currency. */
  limit: number;
  spent: number;
  ratio: number;
  remaining: number;
}

export function budgetUsage(state: AppState, month: string): BudgetUsage[] {
  const range = monthRange(month);
  return state.budgets
    .map((budget) => {
      const spent = txnsIn(state, range)
        .filter((t) => t.kind === 'expense' && t.category === budget.category)
        .reduce((sum, t) => sum + toBase(state, t.amount, t.currency), 0);
      const limit = toBase(state, budget.amount, budget.currency);
      return {
        budget,
        limit,
        spent,
        ratio: limit > 0 ? spent / limit : 0,
        remaining: limit - spent,
      };
    })
    .sort((a, b) => b.ratio - a.ratio);
}

export function accountBalance(state: AppState, accountId: string): number {
  const account = state.accounts.find((a) => a.id === accountId);
  if (!account) return 0;
  return state.txns.filter(isPersonal).reduce((sum, t) => {
    const amount = convert(t.amount, t.currency, account.currency);
    if (t.accountId === accountId) return sum + (t.kind === 'income' ? amount : -amount);
    return t.toAccountId === accountId ? sum + amount : sum;
  }, account.opening);
}

export function netWorth(state: AppState): number {
  return state.accounts.reduce(
    (sum, account) => sum + toBase(state, accountBalance(state, account.id), account.currency),
    0
  );
}

export function currentMonthSpend(state: AppState, month = monthKey(new Date())): number {
  return spendTotal(state, monthRange(month));
}

export function monthBudgetTotal(state: AppState): number {
  return state.budgets.reduce((sum, b) => sum + toBase(state, b.amount, b.currency), 0);
}

export function householdSpend(state: AppState, range: Range): number {
  return txnsIn(state, range)
    .filter((t) => t.kind === 'expense' && t.household)
    .reduce((sum, t) => sum + txnAmount(state, t), 0);
}

export interface UpcomingBill {
  rule: RecurringRule;
  due: string;
  daysAway: number;
  amount: number;
}

/** The next unpaid bills, soonest first, with how many days away each one is. */
export function upcomingBills(state: AppState, limit = 3): UpcomingBill[] {
  const today = isoDate(new Date());
  const now = fromISO(today).getTime();
  return state.recurring
    .filter((rule) => rule.kind === 'expense' && rule.amount > 0)
    .map((rule) => {
      const due = occurrence(rule.anchor, rule.frequency, rule.nextIndex);
      return { rule, due, daysAway: Math.round((fromISO(due).getTime() - now) / 86_400_000), amount: toBase(state, rule.amount, rule.currency) };
    })
    .filter((bill) => bill.due >= today)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0))
    .slice(0, limit);
}

export interface MonthProjection {
  /** What the month ends with if the known bills land: money on hand minus them. */
  projected: number;
  /** Bills counted, in the display currency. */
  counted: UpcomingBill[];
  /** Rules with no usable amount, named so nothing is silently dropped. */
  uncounted: RecurringRule[];
}

/**
 * Money on hand minus every bill not paid yet that falls due by the end of this month:
 * the late ones, which are still owed, and each week of a weekly one. A rule with no
 * amount is never guessed at: it is returned as uncounted so the screen can say so.
 */
export function monthProjection(state: AppState, now = new Date()): MonthProjection {
  const today = isoDate(now);
  const end = isoDate(monthRange(monthKey(now)).end);
  const counted: UpcomingBill[] = [];
  const uncounted: RecurringRule[] = [];
  for (const rule of state.recurring) {
    if (rule.kind !== 'expense') continue;
    let due = occurrence(rule.anchor, rule.frequency, rule.nextIndex);
    if (due > end) continue;
    if (!(rule.amount > 0)) { uncounted.push(rule); continue; }
    const amount = toBase(state, rule.amount, rule.currency);
    for (let index = rule.nextIndex; due <= end; due = occurrence(rule.anchor, rule.frequency, ++index)) {
      counted.push({ rule, due, daysAway: Math.round((fromISO(due).getTime() - fromISO(today).getTime()) / 86_400_000), amount });
    }
  }
  counted.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const projected = counted.reduce((sum, bill) => sum - bill.amount, netWorth(state));
  return { projected, counted, uncounted };
}

/** The counted bills with one line per rule, for a sentence that lists them. */
export function billsByRule(counted: UpcomingBill[]): { title: string; amount: number; times: number }[] {
  const rules = new Map<string, { title: string; amount: number; times: number }>();
  for (const { rule, amount } of counted) {
    const line = rules.get(rule.id) ?? { title: rule.title, amount: 0, times: 0 };
    rules.set(rule.id, { ...line, amount: line.amount + amount, times: line.times + 1 });
  }
  return [...rules.values()];
}

export interface MonthRecap {
  month: string;
  previous: string;
  /** The month is still going, so it is held against the same days of the one before. */
  soFar: boolean;
  spent: number;
  /** Spent in the month before, or in the same days of it. */
  before: number;
  income: number;
  count: number;
  top: CategorySlice;
  day: { date: string; amount: number };
  place?: PlaceSlice;
  /** The category that went up the most, when there is a month to compare with. */
  grew?: { category: CategoryId; by: number };
}

/** Null when nothing was spent in the month. */
export function monthRecap(state: AppState, month: string, now = new Date()): MonthRecap | null {
  const range = monthRange(month);
  const soFar = month === monthKey(now);
  const previous = monthKey(new Date(range.start.getFullYear(), range.start.getMonth() - 1, 1));
  const past = monthRange(previous);
  if (soFar) {
    range.end = now;
    past.end = new Date(past.start.getFullYear(), past.start.getMonth(), Math.min(now.getDate(), past.end.getDate()));
  }
  const slices = byCategory(state, range);
  if (!slices.length) return null;
  const before = spendTotal(state, past);
  const old = new Map(byCategory(state, past).map((slice) => [slice.category, slice.amount]));
  const rise = slices
    .filter((slice) => slice.category !== 'other')
    .map((slice) => ({ category: slice.category, by: slice.amount - (old.get(slice.category) ?? 0) }))
    .sort((a, b) => b.by - a.by)[0];
  return {
    month,
    previous,
    soFar,
    spent: spendTotal(state, range),
    before,
    income: incomeTotal(state, range),
    count: txnsIn(state, range).length,
    // A named category says more than "other", so that one leads only when it is alone.
    top: slices.find((slice) => slice.category !== 'other') ?? slices[0],
    day: dailySeries(state, range).reduce((most, day) => (day.amount > most.amount ? day : most)),
    place: topPlaces(state, range, 1)[0],
    grew: before > 0 && rise && rise.by >= 1 ? rise : undefined,
  };
}

export interface DailyAllowance {
  /** What is left of the month's budgets, shared over the days still to come. */
  amount: number;
  /** How far past the budgets the month already is, or 0. */
  over: number;
}

/** Spent in the categories that have a budget. Rent never counts against a food budget. */
export function budgetedSpend(state: AppState, range: Range): number {
  const covered = new Set(state.budgets.map((budget) => budget.category));
  return txnsIn(state, range)
    .filter((t) => t.kind === 'expense' && covered.has(t.category))
    .reduce((sum, t) => sum + txnAmount(state, t), 0);
}

export interface MonthLine {
  /** Spent up to and including each day: up to today for the month still going. */
  days: number[];
  /** The whole month before it, the same way. */
  before: number[];
  /** How many days wide the picture is. */
  length: number;
}

/** The month as a line that only rises, with the month before to hold it against. */
export function monthLine(state: AppState, month: string, now = new Date()): MonthLine {
  const running = (range: Range) => {
    let sum = 0;
    return dailySeries(state, range).map((day) => (sum += day.amount));
  };
  const range = monthRange(month);
  const past = monthRange(monthKey(new Date(range.start.getFullYear(), range.start.getMonth() - 1, 1)));
  const length = range.end.getDate();
  const days = running(range);
  return { days: month === monthKey(now) ? days.slice(0, now.getDate()) : days, before: running(past).slice(0, length), length };
}

/** Null when there is no budget to share out. */
export function dailyAllowance(state: AppState, now = new Date()): DailyAllowance | null {
  const limit = monthBudgetTotal(state);
  if (limit <= 0) return null;
  const left = limit - budgetedSpend(state, monthRange(monthKey(now)));
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  // Never more than he actually has.
  return { amount: Math.max(0, Math.min(left, netWorth(state))) / days, over: Math.max(0, -left) };
}

const COMMON: CategoryId[] = ['food', 'groceries', 'transport', 'fuel', 'bills', 'shopping', 'health'];

/** The spending categories used most lately, topped up with the common ones. */
export function frequentCategories(state: AppState, count: number): CategoryId[] {
  const since = isoDate(new Date(Date.now() - 90 * 86_400_000));
  const uses = new Map<CategoryId, number>();
  for (const txn of state.txns) {
    if (txn.kind === 'expense' && txn.category !== 'other' && txn.date >= since) uses.set(txn.category, (uses.get(txn.category) ?? 0) + 1);
  }
  const used = [...uses.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  return [...new Set([...used, ...COMMON])].slice(0, count);
}

/** Amounts recorded more than once in a category and currency, most used first. */
export function usualAmounts(state: AppState, category: CategoryId, currency: CurrencyCode, count = 4): number[] {
  const uses = new Map<number, number>();
  for (const txn of state.txns) {
    if (txn.category === category && txn.currency === currency) uses.set(txn.amount, (uses.get(txn.amount) ?? 0) + 1);
  }
  return [...uses.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, count).map(([amount]) => amount);
}
