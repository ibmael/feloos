import type { AppState, Account, Txn } from '../types';
import type { CategoryId } from './categories';
import type { CountryCode, CurrencyCode } from './money';
import { CURRENCIES, currencyForCountry } from './money';
import { isoDate } from './dates';

/** Small deterministic PRNG so the sample data is the same on every device. */
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

interface MerchantSpec {
  name: string;
  min: number;
  max: number;
}

const POOLS: { category: CategoryId; weight: number; merchants: MerchantSpec[] }[] = [
  { category: 'food', weight: 5, merchants: [
    { name: 'Talabat', min: 120, max: 380 },
    { name: 'McDonald’s', min: 95, max: 240 },
    { name: 'Koshary El Tahrir', min: 45, max: 90 },
    { name: 'Starbucks', min: 85, max: 190 },
    { name: 'Abou Tarek', min: 60, max: 140 },
  ] },
  { category: 'groceries', weight: 4, merchants: [
    { name: 'Carrefour', min: 240, max: 900 },
    { name: 'Seoudi Market', min: 150, max: 520 },
    { name: 'Metro Market', min: 90, max: 380 },
  ] },
  { category: 'transport', weight: 3, merchants: [
    { name: 'Uber', min: 45, max: 180 },
    { name: 'Careem', min: 40, max: 160 },
    { name: 'Cairo Metro', min: 8, max: 20 },
  ] },
  { category: 'fuel', weight: 2, merchants: [
    { name: 'Total', min: 250, max: 700 },
    { name: 'Shell', min: 250, max: 700 },
    { name: 'Wataniya', min: 200, max: 600 },
  ] },
  { category: 'bills', weight: 2, merchants: [
    { name: 'Vodafone', min: 150, max: 420 },
    { name: 'Electricity', min: 220, max: 640 },
    { name: 'Netflix', min: 165, max: 165 },
  ] },
  { category: 'shopping', weight: 2, merchants: [
    { name: 'Amazon.eg', min: 180, max: 1200 },
    { name: 'Noon', min: 150, max: 900 },
    { name: 'Zara', min: 400, max: 1500 },
  ] },
  { category: 'entertainment', weight: 1, merchants: [
    { name: 'VOX Cinemas', min: 90, max: 260 },
    { name: 'PlayStation Store', min: 120, max: 400 },
  ] },
  { category: 'health', weight: 1, merchants: [
    { name: 'El Ezaby Pharmacy', min: 60, max: 320 },
    { name: 'Lab tests', min: 150, max: 500 },
  ] },
  { category: 'education', weight: 1, merchants: [
    { name: 'Udemy', min: 90, max: 400 },
    { name: 'Bookstore', min: 80, max: 350 },
  ] },
  { category: 'installments', weight: 1, merchants: [
    { name: 'valU', min: 450, max: 900 },
  ] },
  { category: 'other', weight: 1, merchants: [
    { name: 'ATM cash', min: 100, max: 500 },
  ] },
];

const WEIGHTED: CategoryId[] = POOLS.flatMap((p) => Array<CategoryId>(p.weight).fill(p.category));

export function buildAccounts(country: CountryCode, base: CurrencyCode): Account[] {
  const bank = country === 'DE' ? 'N26' : country === 'SA' ? 'Al Rajhi' : country === 'AE' ? 'Emirates NBD' : 'CIB';
  const wallet = country === 'DE' ? 'PayPal' : country === 'SA' ? 'STC Pay' : country === 'AE' ? 'e& money' : 'Vodafone Cash';
  return [
    { id: 'acc_bank', name: bank, kind: 'bank', currency: base, opening: 18400, color: '#0E7490' },
    { id: 'acc_cash', name: 'Cash', kind: 'cash', currency: base, opening: 1250, color: '#5B7FD4' },
    { id: 'acc_wallet', name: wallet, kind: 'wallet', currency: base, opening: 640, color: '#C2607E' },
  ];
}

export function buildSampleTxns(base: CurrencyCode, months = 3): Txn[] {
  const random = rng(20261212);
  const out: Txn[] = [];
  const today = new Date();
  let n = 0;

  for (let offset = 0; offset < months; offset += 1) {
    const cursor = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    const lastDay = offset === 0 ? today.getDate() : new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const count = offset === 0 ? Math.max(10, Math.round(lastDay * 0.95)) : 26 + Math.floor(random() * 6);

    for (let i = 0; i < count; i += 1) {
      const category = WEIGHTED[Math.floor(random() * WEIGHTED.length)];
      const pool = POOLS.find((p) => p.category === category)!;
      const merchant = pool.merchants[Math.floor(random() * pool.merchants.length)];
      const amount = Math.round((merchant.min + random() * (merchant.max - merchant.min)) * 100) / 100;
      const day = 1 + Math.floor(random() * lastDay);
      const date = new Date(cursor.getFullYear(), cursor.getMonth(), day);
      const accountId = random() > 0.72 ? 'acc_cash' : random() > 0.4 ? 'acc_bank' : 'acc_wallet';
      n += 1;
      out.push({
        id: `seed_${n}`,
        amount,
        currency: base,
        kind: 'expense',
        category,
        accountId,
        note: '',
        merchant: merchant.name,
        date: isoDate(date),
        source: 'sample',
        createdAt: date.getTime() + i,
        household: category === 'groceries' || category === 'bills' || category === 'rent',
      });
    }

    // Salary on the 1st.
    const salaryDate = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    n += 1;
    out.push({
      id: `seed_${n}`,
      amount: 26000,
      currency: base,
      kind: 'income',
      category: 'salary',
      accountId: 'acc_bank',
      note: '',
      merchant: 'Salary',
      date: isoDate(salaryDate),
      source: 'sample',
      createdAt: salaryDate.getTime(),
    });

    // Something today and cash out of the bank today, so the daily card has a
    // real picture from the first run. A withdrawal is not spending.
    if (offset === 0) {
      const todayNoon = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 13, 20);
      n += 1;
      out.push({
        id: `seed_${n}`,
        amount: 165,
        currency: base,
        kind: 'expense',
        category: 'food',
        accountId: 'acc_wallet',
        note: '',
        merchant: 'Talabat',
        date: isoDate(todayNoon),
        source: 'sample',
        createdAt: todayNoon.getTime(),
      });
      n += 1;
      out.push({
        id: `seed_${n}`,
        amount: 1500,
        currency: base,
        kind: 'withdrawal',
        category: 'other',
        accountId: 'acc_bank',
        note: '',
        merchant: 'ATM',
        date: isoDate(todayNoon),
        source: 'sample',
        createdAt: todayNoon.getTime() + 60_000,
      });
    }
  }

  return out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt));
}

export function createSeedState(params: {
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
  sample: boolean;
}): AppState {
  const { name, country, currency, sample } = params;
  return {
    version: 1,
    settings: {
      lang: 'en',
      country,
      currency,
      name,
      budgetAlerts: true,
      alertAt: 80,
      onboarded: false,
    },
    accounts: buildAccounts(country, currency),
    txns: sample ? buildSampleTxns(currency) : [],
    budgets: [
      { id: 'bud_food', category: 'food', amount: 3000, currency, alertAt: 80 },
      { id: 'bud_groceries', category: 'groceries', amount: 4500, currency, alertAt: 80 },
      { id: 'bud_transport', category: 'transport', amount: 1200, currency, alertAt: 80 },
      { id: 'bud_fuel', category: 'fuel', amount: 1800, currency, alertAt: 80 },
      { id: 'bud_bills', category: 'bills', amount: 1400, currency, alertAt: 80 },
      { id: 'bud_shopping', category: 'shopping', amount: 2000, currency, alertAt: 80 },
    ],
    goals: sample
      ? [
          { id: 'goal_1', name: 'New laptop', emoji: '💻', target: 45000, saved: 12400, currency, deadline: undefined },
          { id: 'goal_2', name: 'Emergency fund', emoji: '🛟', target: 30000, saved: 9800, currency },
          { id: 'goal_3', name: 'Saudi relocation', emoji: '✈️', target: 60000, saved: 18500, currency },
        ]
      : [],
    household: {
      enabled: true,
      name: 'Home',
      budget: 9000,
      currency,
      members: [
        { id: 'mem_you', name, share: 0.6 },
        { id: 'mem_family', name: 'Family', share: 0.4 },
      ],
    },
    alertsSeen: [],
  };
}

export function currencyFor(country: CountryCode): CurrencyCode {
  return currencyForCountry(country) ?? CURRENCIES.EGP.code;
}
