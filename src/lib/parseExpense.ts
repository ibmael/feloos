import { detectCategory, type CategoryId } from './categories';
import { parseAmount, type CurrencyCode } from './money';
import { isoDate } from './dates';

export interface ParsedExpense {
  amount: number | null;
  currency?: CurrencyCode;
  category: CategoryId;
  merchant?: string;
  note?: string;
  date?: string;
  kind: 'expense' | 'income';
}

const CURRENCY_WORDS: { words: string[]; code: CurrencyCode }[] = [
  { words: ['جنيه', 'جنية', 'ج.م', 'egp', 'pound', 'pounds', 'le'], code: 'EGP' },
  { words: ['ريال', 'sar', 'riyal', 'riyals', 'sr'], code: 'SAR' },
  { words: ['درهم', 'aed', 'dirham', 'dirhams'], code: 'AED' },
  { words: ['يورو', 'eur', 'euro', 'euros'], code: 'EUR' },
];

const MERCHANTS: { name: string; category: CategoryId }[] = [
  { name: 'Talabat', category: 'food' },
  { name: 'McDonald’s', category: 'food' },
  { name: 'Starbucks', category: 'food' },
  { name: 'Carrefour', category: 'groceries' },
  { name: 'Seoudi Market', category: 'groceries' },
  { name: 'Uber', category: 'transport' },
  { name: 'Careem', category: 'transport' },
  { name: 'Total', category: 'fuel' },
  { name: 'Shell', category: 'fuel' },
  { name: 'Wataniya', category: 'fuel' },
  { name: 'Vodafone', category: 'bills' },
  { name: 'Amazon.eg', category: 'shopping' },
  { name: 'Noon', category: 'shopping' },
  { name: 'Netflix', category: 'bills' },
];

const INCOME_WORDS = ['salary', 'received', 'income', 'bonus', 'refund', 'راتب', 'دخل', 'استرداد', 'مكافأة'];

const NOISE = [
  'i spent', 'spent', 'paid', 'pay', 'cost', 'bought', 'for', 'on', 'at', 'from', 'about',
  'صرفت', 'دفعت', 'على', 'في', 'من', 'بـ', 'ب',
  'pounds', 'pound', 'egp', 'جنيه', 'جنية', 'ريال', 'درهم', 'يورو',
  'riyals', 'dirhams', 'euros', 'sar', 'aed', 'eur',
  'today', 'yesterday', 'النهاردة', 'امبارح',
];

/** Understand a spoken-style sentence: "150 pounds on fuel", "١٥٠ جنيه بنزين". */
export function parseExpenseSentence(raw: string): ParsedExpense {
  const text = raw.trim();
  const lower = text.toLowerCase();

  const amount = parseAmount(text);
  const currencyHit = CURRENCY_WORDS.find((entry) => entry.words.some((word) => lower.includes(word)));
  const merchantHit = MERCHANTS.find((entry) => lower.includes(entry.name.toLowerCase()));
  const category = merchantHit?.category ?? detectCategory(text) ?? 'other';
  const kind: 'expense' | 'income' = INCOME_WORDS.some((word) => lower.includes(word)) ? 'income' : 'expense';

  let date: string | undefined;
  if (lower.includes('yesterday') || lower.includes('امبارح')) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    date = isoDate(d);
  }

  let note = lower;
  for (const word of NOISE) note = note.split(word).join(' ');
  if (merchantHit) note = note.split(merchantHit.name.toLowerCase()).join(' ');
  if (amount !== null) note = note.split(String(amount)).join(' ');
  note = note.replace(/\s+/g, ' ').trim();

  return {
    amount,
    currency: currencyHit?.code,
    category,
    merchant: merchantHit?.name,
    note: note.length > 1 ? note : undefined,
    date,
    kind,
  };
}
