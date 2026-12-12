import { detectCategory, type CategoryId } from './categories';
import { parseAmount, type CurrencyCode } from './money';

export interface ParsedMessage {
  amount: number;
  currency?: CurrencyCode;
  kind: 'expense' | 'income' | 'withdrawal';
  merchant?: string;
  category: CategoryId;
  bank?: string;
  card?: string;
}

const CURRENCY_HINTS: { pattern: RegExp; code: CurrencyCode }[] = [
  { pattern: /\bEGP\b|جنيه|ج\.م/i, code: 'EGP' },
  { pattern: /\bSAR\b|ر\.س|ريال/i, code: 'SAR' },
  { pattern: /\bAED\b|د\.إ|درهم/i, code: 'AED' },
  { pattern: /\bEUR\b|€|euro/i, code: 'EUR' },
];

const BANKS: { pattern: RegExp; name: string }[] = [
  { pattern: /CIB/i, name: 'CIB' },
  { pattern: /NBE|National Bank of Egypt/i, name: 'NBE' },
  { pattern: /Banque Misr|بنك مصر/i, name: 'Banque Misr' },
  { pattern: /QNB|Qatar National/i, name: 'QNB' },
  { pattern: /Al Rajhi|الراجحي/i, name: 'Al Rajhi' },
  { pattern: /SNB|Saudi National/i, name: 'SNB' },
  { pattern: /Riyad Bank|الرياض/i, name: 'Riyad Bank' },
  { pattern: /Emirates NBD/i, name: 'Emirates NBD' },
  { pattern: /ADCB/i, name: 'ADCB' },
  { pattern: /FAB|First Abu Dhabi/i, name: 'FAB' },
  { pattern: /N26/i, name: 'N26' },
  { pattern: /Sparkasse/i, name: 'Sparkasse' },
  { pattern: /Deutsche Bank/i, name: 'Deutsche Bank' },
  { pattern: /Vodafone Cash|فودافون كاش/i, name: 'Vodafone Cash' },
  { pattern: /STC Pay/i, name: 'STC Pay' },
];

const INCOME_PATTERNS = /credit(ed)?|deposit(ed)?|received|salary|refund|transfer in|أضيف|ايداع|إيداع|راتب|استرداد|وارد/i;
const EXPENSE_PATTERNS = /debit(ed)?|purchase|paid|payment|withdraw|خصم|سحب|شراء|دفع/i;
/** Cash out of a bank account or wallet: money that moved, not money spent. */
const WITHDRAW_PATTERNS =
  /atm|cash\s*withdrawal|withdrawal|withdrew|cash\s*out|سحب\s*نقد[يى]|صراف|ماكين[ةه]|سحب/i;

/** Pull the merchant out of the usual phrasings banks use. */
function extractMerchant(text: string): string | undefined {
  const patterns = [
    /\bat\s+([A-Z0-9][\w&.'’\- ]{1,28}?)(?:\s+on\b|\s+at\b|[,.]|$)/i,
    /\bmerchant[:\s]+([\w&.'’\- ]{2,28})/i,
    /\bbei\s+([A-ZÄÖÜ][\w&.'’\- ]{1,28}?)(?:[,.]|$)/i,
    /لدى\s+([\u0600-\u06FF\w&.'’\- ]{2,28}?)(?:[,.]|$)/,
    /من\s+([\u0600-\u06FF\w&.'’\- ]{2,28}?)(?:[,.]|$)/,
    /\bfrom\s+([A-Z0-9][\w&.'’\- ]{1,28}?)(?:[,.]|$)/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      const value = match[1].trim().replace(/\s+(on|at|في|على)$/i, '');
      if (value.length > 1 && !/^[\d.,]+$/.test(value)) return value;
    }
  }
  return undefined;
}

/** Read a bank SMS or a bank/wallet notification into a transaction draft. */
export function parseBankMessage(raw: string): ParsedMessage | null {
  const text = raw.trim();
  if (!text) return null;

  // Prefer the amount that sits next to a currency marker, so balances are ignored.
  let amount: number | null = null;
  const currencyNear = text.match(/(?:EGP|SAR|AED|EUR|€|جنيه|ريال|درهم|يورو)\s*([\d.,]+)|([\d.,]+)\s*(?:EGP|SAR|AED|EUR|€|جنيه|ريال|درهم|يورو)/i);
  if (currencyNear) {
    amount = parseAmount(currencyNear[1] ?? currencyNear[2] ?? '');
  }
  if (amount === null) {
    const all = [...text.matchAll(/(\d[\d.,]*)/g)].map((m) => parseAmount(m[1])).filter((v): v is number => v !== null && v > 0);
    if (!all.length) return null;
    amount = Math.max(...all);
  }
  if (!amount || amount <= 0) return null;

  const currencyHit = CURRENCY_HINTS.find((hint) => hint.pattern.test(text));
  const bank = BANKS.find((entry) => entry.pattern.test(text))?.name;
  const merchant = extractMerchant(text);
  const isIncome = INCOME_PATTERNS.test(text) && !EXPENSE_PATTERNS.test(text);
  const isWithdrawal = !isIncome && WITHDRAW_PATTERNS.test(text);
  const category = detectCategory(`${merchant ?? ''} ${text}`) ?? 'other';
  const card = text.match(/(?:card|كارت|بطاقة)[^\d]{0,12}(\d{4})/i)?.[1];

  return {
    amount,
    currency: currencyHit?.code,
    kind: isIncome ? 'income' : isWithdrawal ? 'withdrawal' : 'expense',
    merchant,
    category: isIncome ? 'salary' : isWithdrawal ? 'other' : category,
    bank,
    card,
  };
}

export const SAMPLE_MESSAGES = [
  'CIB: Purchase EGP 250.00 at Carrefour on 12/12 14:32. Avail bal EGP 4,120.30',
  'تم خصم مبلغ 380.00 جنيه من حسابك المنتهي بـ 4821 لدى طلبات. الرصيد المتاح 6,240 جنيه',
  'Al Rajhi: Card purchase SAR 96.50 at Tamimi Markets. Available balance SAR 3,412.10',
  'ADCB: AED 45.00 debited from card ending 9012 at Careem. Bal AED 2,180.75',
  'N26: Zahlung 12,40 EUR bei REWE MARKT GmbH. Kontostand 842,10 EUR',
  'Vodafone Cash: تم إيداع 500 جنيه في محفظتك من رقم 0106xxxxxxx',
  'CIB: ATM cash withdrawal EGP 1,000.00 on 12/12 at CIB Maadi branch. Avail bal EGP 3,120.30',
  'تم سحب مبلغ 500.00 جنيه من ماكينة الصراف الآلي بحسابك المنتهي بـ 4821. الرصيد المتاح 5,740 جنيه',
];
