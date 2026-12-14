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
  return state.txns
    .filter((t) => isPersonal(t) && t.accountId === accountId)
    .reduce((sum, t) => sum + (t.kind === 'income' ? 1 : -1) * convert(t.amount, t.currency, account.currency), account.opening);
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
 * Money on hand minus every expense rule still due before this month ends. A rule with
 * no amount is never guessed at: it is returned as uncounted so the screen can say so.
 */
export function monthProjection(state: AppState): MonthProjection {
  const today = isoDate(new Date());
  const month = monthKey(new Date());
  const counted: UpcomingBill[] = [];
  const uncounted: RecurringRule[] = [];
  for (const rule of state.recurring) {
    if (rule.kind !== 'expense') continue;
    const due = occurrence(rule.anchor, rule.frequency, rule.nextIndex);
    if (due < today || !due.startsWith(month)) continue;
    if (!(rule.amount > 0)) { uncounted.push(rule); continue; }
    counted.push({
      rule,
      due,
      daysAway: Math.round((fromISO(due).getTime() - fromISO(today).getTime()) / 86_400_000),
      amount: toBase(state, rule.amount, rule.currency),
    });
  }
  counted.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  const projected = counted.reduce((sum, bill) => sum - bill.amount, netWorth(state));
  return { projected, counted, uncounted };
}
