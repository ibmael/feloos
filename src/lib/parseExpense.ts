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

const CURRENCY_WORDS: Record<string, CurrencyCode> = {
  جنيه: 'EGP', جنية: 'EGP', جنيهات: 'EGP', 'ج.م': 'EGP', egp: 'EGP', le: 'EGP', pound: 'EGP', pounds: 'EGP',
  ريال: 'SAR', ريالات: 'SAR', 'ر.س': 'SAR', sar: 'SAR', sr: 'SAR', riyal: 'SAR', riyals: 'SAR',
  درهم: 'AED', دراهم: 'AED', 'د.إ': 'AED', aed: 'AED', dirham: 'AED', dirhams: 'AED',
  يورو: 'EUR', eur: 'EUR', euro: 'EUR', euros: 'EUR', '€': 'EUR',
};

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

const INCOME_WORDS = ['salary', 'received', 'income', 'bonus', 'refund', 'راتب', 'مرتب', 'المرتب', 'قبضت', 'دخل', 'استرداد', 'مكافأة'];
const YESTERDAY = ['yesterday', 'امبارح', 'إمبارح', 'أمس'];

/** Whole words that say nothing about what was bought. */
const NOISE = new Set([
  'i', 'spent', 'paid', 'pay', 'cost', 'bought', 'for', 'on', 'at', 'from', 'about', 'a', 'the', 'today',
  'received', 'قبضت', 'صرفت', 'دفعت', 'اشتريت', 'جبت', 'على', 'في', 'من', 'ب', 'بـ', 'النهاردة', 'النهارده', ...YESTERDAY,
]);

/** Numbers as they are spoken in Egypt, for a recogniser that writes them out. */
const NUMBER_WORDS: Record<string, number> = {
  واحد: 1, اتنين: 2, تلاتة: 3, تلاته: 3, تلات: 3, أربعة: 4, اربعة: 4, اربع: 4, خمسة: 5, خمسه: 5, خمس: 5, ستة: 6, سته: 6, ست: 6,
  سبعة: 7, سبعه: 7, سبع: 7, تمنية: 8, تمانية: 8, تمن: 8, تسعة: 9, تسعه: 9, تسع: 9, عشرة: 10, عشره: 10, عشر: 10,
  حداشر: 11, اتناشر: 12, تلتاشر: 13, اربعتاشر: 14, خمستاشر: 15, ستاشر: 16, سبعتاشر: 17, تمنتاشر: 18, تسعتاشر: 19,
  عشرين: 20, تلاتين: 30, أربعين: 40, اربعين: 40, خمسين: 50, ستين: 60, سبعين: 70, تمانين: 80, تسعين: 90,
  مية: 100, ميه: 100, مئة: 100, مائة: 100, ميتين: 200, مئتين: 200, تلتمية: 300, تلتميه: 300, ربعمية: 400, ربعميه: 400,
  خمسمية: 500, خمسميه: 500, ستمية: 600, ستميه: 600, سبعمية: 700, سبعميه: 700, تمنمية: 800, تمنميه: 800, تسعمية: 900, تسعميه: 900,
  ألفين: 2000, الفين: 2000,
};
const THOUSAND = new Set(['ألف', 'الف', 'آلاف', 'الاف', 'تلاف']);

const digit = (word: string) => /[\d٠-٩۰-۹]/.test(word);
const bare = (word: string) => word.replace(/^(?:[«"'(،,.!؟?]+)|(?:[»"')،,.!؟?]+)$/g, '');
/** "بخمسين" is "for fifty" and "وخمسين" is "and fifty". */
const spoken = (word: string): number | undefined => NUMBER_WORDS[word] ?? NUMBER_WORDS[word.replace(/^[وب]/, '')];
const thousand = (word: string) => THOUSAND.has(word) || THOUSAND.has(word.replace(/^[وب]/, ''));

/** The first run of spoken numbers: "مية وخمسين" is 150. */
function spokenAmount(words: string[]): { amount: number; from: number; to: number } | null {
  const from = words.findIndex((word) => spoken(word) !== undefined || thousand(word));
  if (from < 0) return null;
  let total = 0;
  let part = 0;
  let to = from;
  for (; to < words.length; to += 1) {
    const value = spoken(words[to]);
    if (thousand(words[to])) {
      total += (part || 1) * 1000;
      part = 0;
    } else if (value !== undefined) part += value;
    else break;
  }
  return { amount: total + part, from, to };
}

/** Understand a spoken-style sentence: "150 pounds on fuel", "١٥٠ جنيه بنزين". */
export function parseExpenseSentence(raw: string): ParsedExpense {
  const text = raw.trim();
  const lower = text.toLowerCase();
  // "150جنيه" and "50EGP" are two words written as one.
  const words = lower.replace(/([\d٠-٩])(?=[^\d٠-٩.,٫٬\s])/g, '$1 ').split(/\s+/).map(bare).filter(Boolean);
  const money = (word?: string) => (word ? CURRENCY_WORDS[word] ?? CURRENCY_WORDS[word.replace(/^(?:ال|ب)/, '')] : undefined);

  // The number next to a currency is the price; "2 coffees 90 pounds" is not 2.
  const numbers = words.map((word, index) => (digit(word) ? index : -1)).filter((index) => index >= 0);
  const priced = numbers.find((index) => money(words[index + 1])) ?? numbers.find((index) => money(words[index - 1]));
  const at = priced ?? numbers[0];
  const said = at === undefined ? spokenAmount(words) : null;
  const amount = at !== undefined ? parseAmount(words[at]) : said?.amount ?? null;
  const currency = words.map(money).find(Boolean);

  const merchantHit = MERCHANTS.find((entry) => lower.includes(entry.name.toLowerCase()));
  const kind: 'expense' | 'income' = words.some((word) => INCOME_WORDS.includes(word)) ? 'income' : 'expense';
  const found = merchantHit?.category ?? detectCategory(text);

  let date: string | undefined;
  if (words.some((word) => YESTERDAY.includes(word))) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    date = isoDate(d);
  }

  const brand = new Set(merchantHit?.name.toLowerCase().split(' '));
  const note = words
    .filter((word, index) => index !== at && !(said && index >= said.from && index < said.to) && !NOISE.has(word) && !money(word) && !brand.has(word))
    .join(' ');

  return {
    amount,
    currency,
    category: kind === 'income' ? (found === 'salary' || found === 'gift' ? found : /salary|راتب|مرتب|قبضت/.test(lower) ? 'salary' : 'unsortedIncome') : found ?? 'other',
    merchant: merchantHit?.name,
    note: note.length > 1 ? note : undefined,
    date,
    kind,
  };
}
