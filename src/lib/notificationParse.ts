import { detectCategory, type CategoryId } from './categories';
import { parseAmount, type CurrencyCode } from './money';
import { normalizeDigits } from './receipt';

/**
 * Turns a notification into a transaction draft.
 *
 * A notification is not a receipt: it is a sentence written by someone else, in
 * whichever language their app happens to use, and it also carries balances,
 * one-time codes and marketing. One wrong amount silently folded into his budget
 * is worse than a purchase he has to add by hand, so this parser only answers
 * when the text actually reads like a payment, and says how sure it is.
 */

export interface CaptureDraft {
  amount: number;
  currency: CurrencyCode | null;
  kind: 'expense' | 'income';
  merchant: string | null;
  category: CategoryId;
  card: string | null;
  source: string;
  confidence: 'high' | 'medium';
  raw: string;
  postedAt: number;
  package: string;
}

export interface NotificationInput {
  package: string;
  title: string;
  text: string;
  postedAt: number;
}

/** Apps that only ever announce money moving. */
const TRUSTED_PACKAGES: { match: RegExp; label: string }[] = [
  { match: /com\.egyptianbanks\.instapay/i, label: 'InstaPay' },
  { match: /com\.instapay/i, label: 'InstaPay' },
  { match: /com\.vodafone\.cash/i, label: 'Vodafone Cash' },
  { match: /com\.etisalat\.cash|com\.eand\.wallet/i, label: 'Wallet' },
  { match: /com\.stcpay|com\.stc\.pay/i, label: 'STC Pay' },
  { match: /com\.cib|com\.nbe|com\.banquemisr|com\.qnb|com\.alrajhi|com\.riyadbank|com\.alahli/i, label: 'Bank' },
];

const CURRENCY_HINTS: { pattern: RegExp; code: CurrencyCode }[] = [
  { pattern: /\bEGP\b|جنيه|ج\.م|جنيها/i, code: 'EGP' },
  { pattern: /\bSAR\b|ر\.س|ريال/i, code: 'SAR' },
  { pattern: /\bAED\b|د\.إ|درهم/i, code: 'AED' },
  { pattern: /\bEUR\b|€|euro/i, code: 'EUR' },
];

/** Words that mean money left the account. */
const SPEND_WORDS =
  /purchase|paid|payment|debited|debit|charged|spent|withdrew|withdrawal|transfer(red)? out|sent|شراء|دفع|خصم|سحب|مسحوب|تم الخصم|مدفوع|تحويل/i;

/** Words that mean money arrived. */
const INCOME_WORDS = /credit(ed)?|deposit(ed)?|received|refund|salary|transfer(red)? in|أضيف|إيداع|ايداع|راتب|استرداد|وارد|استلمت/i;

/** Anything that carries a number but is not a purchase. */
const REJECT_WORDS =
  /otp|one[\s-]*time|verification|passcode|code is|كود|رمز التحقق|كلمة المرور|رصيد|balance|available|متاح|استعلام|عرض|خصم\s*\d+\s*%|offer|promo|discount|cashback|statement|كشف حساب|due|مستحق|تذكير|reminder/i;

const MERCHANT_PATTERNS: RegExp[] = [
  /\bat\s+([A-Z0-9][\w&.'’\- ]{1,28}?)(?:\s+on\b|\s+using\b|\s+with\b|[,.]|$)/i,
  /\bto\s+([A-Z0-9][\w&.'’\- ]{1,28}?)(?:\s+from\b|\s+on\b|[,.]|$)/i,
  /\bmerchant[:\s]+([\w&.'’\- ]{2,28})/i,
  /لدى\s+([\u0600-\u06FF\w&.'’\- ]{2,28}?)(?:[,.]|$)/,
  /إلى\s+([\u0600-\u06FF\w&.'’\- ]{2,28}?)(?:[,.]|$)/,
  /من\s+([\u0600-\u06FF\w&.'’\- ]{2,28}?)(?:[,.]|$)/,
];

function sourceFor(pkg: string, text: string): string {
  const trusted = TRUSTED_PACKAGES.find((entry) => entry.match.test(pkg));
  if (trusted) return trusted.label;
  if (/instapay|انستاباي|إنستاباي/i.test(text)) return 'InstaPay';
  return 'Notification';
}

function extractMerchant(text: string): string | null {
  for (const pattern of MERCHANT_PATTERNS) {
    const match = text.match(pattern);
    const value = match?.[1]
      ?.trim()
      .replace(/\s+(on|at|في|على|using|with)$/i, '')
      .replace(/\s*(?:ببطاقة|بكارت|card|بطاقة)\s*(?:تنتهي|ending)?\s*\d{3,4}\s*$/i, '')
      .trim();
    if (!value || value.length < 2) continue;
    if (/^[\d.,\s]+$/.test(value)) continue;
    if (REJECT_WORDS.test(value)) continue;
    return value;
  }
  return null;
}

/**
 * Reads a notification. Returns null when the text is not a payment, or when it
 * is one but no amount can be read with confidence.
 */
export function parseNotification(input: NotificationInput): CaptureDraft | null {
  const text = `${input.title}\n${input.text}`.trim();
  if (!text) return null;
  if (REJECT_WORDS.test(text)) return null;

  const currency = CURRENCY_HINTS.find((hint) => hint.pattern.test(text))?.code ?? null;
  const spends = SPEND_WORDS.test(text);
  const earns = INCOME_WORDS.test(text);
  const trusted = TRUSTED_PACKAGES.some((entry) => entry.match.test(input.package));

  // Outside a known payment app, both a currency and a money word must be there.
  if (!trusted && (!currency || (!spends && !earns))) return null;
  if (!spends && !earns) return null;

  // Arabic-Indic digits are what half the Egyptian banks actually send, and a
  // card's last four digits are not an amount: strip the card out first.
  const normalized = normalizeDigits(text)
    .replace(/\u066B/g, '.')
    .replace(/\u066C/g, ',')
    .replace(
    /(?:card|كارت|بطاقة|تنتهي|ending)[^\d]{0,14}\d{3,4}/gi,
    ' '
  );

  // The amount has to sit next to a currency marker, or the text has to be from
  // a payment app and hold exactly one number. Anything else is a guess.
  let amount: number | null = null;
  let confidence: 'high' | 'medium' = 'high';
  const near = normalized.match(
    /(?:EGP|SAR|AED|EUR|€|جنيه|ريال|درهم|يورو)\s*([\d.,]+)|([\d.,]+)\s*(?:EGP|SAR|AED|EUR|€|جنيه|ريال|درهم|يورو)/i
  );
  if (near) {
    amount = parseAmount(near[1] ?? near[2] ?? '');
  } else if (trusted) {
    const numbers = [...normalized.matchAll(/(\d[\d.,]*)/g)]
      .map((match) => parseAmount(match[1]))
      .filter((value): value is number => value !== null && value > 0 && value < 1_000_000);
    const unique = [...new Set(numbers)];
    if (unique.length === 1) {
      amount = unique[0];
      confidence = 'medium';
    }
  }
  if (amount === null || amount <= 0) return null;

  const merchant = extractMerchant(text);
  const kind: 'expense' | 'income' = earns && !spends ? 'income' : 'expense';
  const card = text.match(/(?:card|كارت|بطاقة|تنتهي|ending)[^\d]{0,14}(\d{4})/i)?.[1] ?? null;
  const category = kind === 'income' ? 'salary' : detectCategory(`${merchant ?? ''} ${text}`) ?? 'other';

  return {
    amount,
    currency,
    kind,
    merchant,
    category,
    card,
    source: sourceFor(input.package, text),
    confidence,
    raw: text,
    postedAt: input.postedAt,
    package: input.package,
  };
}

/**
 * The key two notifications share when they are the same purchase. Banks repeat
 * the same notification (group summary, re-post after a reboot), so the key is
 * built from what the purchase is, not from when it arrived.
 */
export function captureKey(draft: Pick<CaptureDraft, 'package' | 'amount' | 'merchant' | 'postedAt'>): string {
  const day = new Date(draft.postedAt).toISOString().slice(0, 10);
  return [draft.package, draft.amount.toFixed(2), (draft.merchant ?? '').toLowerCase().trim(), day].join('|');
}
