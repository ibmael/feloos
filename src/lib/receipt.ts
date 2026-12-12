import { detectCategory, type CategoryId } from './categories';
import { parseAmount, type CurrencyCode } from './money';

/**
 * Reading a receipt is split in two: OCR turns the photo into text (see `ocr.ts`,
 * which uses Google ML Kit on the device), and this file turns that text into a
 * draft the user confirms. Nothing here invents a number: when the total cannot
 * be found the draft says so and the form asks for it.
 */

export interface ReceiptDraft {
  total: number | null;
  /** Why there is no total, so the screen can say something honest. */
  totalReason?: 'empty' | 'no-total-line';
  merchant: string | null;
  /** yyyy-mm-dd */
  date: string | null;
  currency: CurrencyCode | null;
  category: CategoryId | null;
  hasArabic: boolean;
  lines: string[];
}

const TOTAL_WORDS =
  /(grand\s*total|total\s*(due|amount|to\s*pay)?|amount\s*due|balance\s*due|net\s*total|to\s*pay|الإجمالي|الاجمالي|إجمالي|اجمالي|الإجمالى|المجموع|المطلوب|المستحق)/i;

/** Lines that look like a total but are not the final one. */
const NOT_TOTAL =
  /(sub\s*-?\s*total|subtotal|before\s*tax|tax|vat|gst|change|tendered|tip|discount|service|saving|ضريبة|خدمة|الباقي|المتبقي|الخصم|توفير|قبل\s*الضريبة|ض\.ر)/i;

const MERCHANT_NOISE =
  /(receipt|invoice|tax|vat|tel|phone|date|time|cashier|branch|order|table|version|copy|customer|terminal|merchant\s*id|auth|approval|total|amount|change|vat\s*no|فاتورة|إيصال|ايصال|ضريبية|هاتف|تليفون|تاريخ|وقت|فرع|كاشير|رقم|ب\.ت|الإجمالي|الاجمالي|إجمالي|اجمالي|المجموع|المطلوب|المستحق|ضريبة|خدمة|الباقي|الخصم)/i;

/**
 * A merchant name is a short run of real words. OCR noise looks like "VERSION)"
 * or "ا حتب إلا جمالي": one real word with punctuation, or a pile of single
 * letters. Filling a field with that is worse than leaving it empty, because it
 * can be saved without anyone noticing.
 */
function looksLikeMerchantName(line: string): boolean {
  const text = line.trim();
  if (text.length < 3 || text.length > 40) return false;
  if (MERCHANT_NOISE.test(text)) return false;
  if (/[\d٠-٩]/.test(text)) return false; // names do not carry numbers
  const letters = text.replace(/[^\p{L}]/gu, '');
  if (letters.length < 4) return false;
  if (letters.length / text.length < 0.6) return false; // symbols and punctuation
  const words = text.split(/\s+/).filter(Boolean);
  const lengths = words.map((word) => word.replace(/[^\p{L}]/gu, '').length);
  if (lengths.some((length) => length === 1)) return false; // "ا حتب إلا جمالي"
  if (!lengths.some((length) => length >= 3)) return false;
  const short = lengths.filter((length) => length <= 2).length;
  if (words.length >= 3 && short / words.length > 0.5) return false;
  return true;
}

const CURRENCY_HINTS: { pattern: RegExp; code: CurrencyCode }[] = [
  { pattern: /\bEGP\b|جنيه|ج\.م/i, code: 'EGP' },
  { pattern: /\bSAR\b|ر\.س|ريال/i, code: 'SAR' },
  { pattern: /\bAED\b|د\.إ|درهم/i, code: 'AED' },
  { pattern: /\bEUR\b|€|euro/i, code: 'EUR' },
];

const ARABIC_DIGITS = /[٠-٩۰-۹]/;

export function normalizeDigits(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
}

/** Numbers on a line, skipping dates, times, barcodes and invoice numbers. */
function amountsOn(line: string): number[] {
  const clean = normalizeDigits(line)
    .replace(/\u066B/g, '.') // Arabic decimal separator
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ') // times
    .replace(/\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}/g, ' ') // dates
    .replace(/\b\d{9,}\b/g, ' '); // barcodes, invoice ids
  const matches = clean.match(/\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/g) ?? [];
  const values: number[] = [];
  for (const raw of matches) {
    const value = parseAmount(raw);
    if (value === null || value <= 0) continue;
    if (value > 1_000_000) continue; // invoice ids that slipped through
    values.push(value);
  }
  return values;
}

function pickTotal(lines: string[]): { total: number | null; reason?: ReceiptDraft['totalReason'] } {
  const candidates: number[] = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!TOTAL_WORDS.test(line) || NOT_TOTAL.test(line)) continue;
    const values = amountsOn(line);
    if (values.length) {
      candidates.push(Math.max(...values));
      continue;
    }
    // The keyword sits on its own line and the amount on the next one or two.
    for (let ahead = 1; ahead <= 2 && index + ahead < lines.length; ahead += 1) {
      const next = lines[index + ahead];
      if (TOTAL_WORDS.test(next)) break;
      const nextValues = amountsOn(next);
      if (nextValues.length) {
        candidates.push(Math.max(...nextValues));
        break;
      }
    }
  }
  if (candidates.length) return { total: Math.max(...candidates) };
  return { total: null, reason: 'no-total-line' };
}

function pickMerchant(lines: string[]): string | null {
  for (const line of lines.slice(0, 5)) {
    if (!looksLikeMerchantName(line)) continue;
    return line.trim().replace(/\s{2,}/g, ' ');
  }
  return null;
}

function isoFrom(year: number, month: number, day: number): string | null {
  const fullYear = year < 100 ? 2000 + year : year;
  if (fullYear < 2000 || fullYear > 2100) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(fullYear, month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (date.getTime() > today.getTime()) return null; // a receipt is never in the future
  return `${fullYear}-${`${month}`.padStart(2, '0')}-${`${day}`.padStart(2, '0')}`;
}

function pickDate(text: string): string | null {
  const clean = normalizeDigits(text);
  const iso = clean.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (iso) {
    const found = isoFrom(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    if (found) return found;
  }
  const short = clean.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (short) {
    const first = Number(short[1]);
    const second = Number(short[2]);
    const year = Number(short[3]);
    // Day-first is the habit on Egyptian and Gulf receipts; swap only when the
    // numbers force it (e.g. 12/25/2026).
    const dayFirst = first > 12 ? true : second > 12 ? false : true;
    const found = dayFirst ? isoFrom(year, second, first) : isoFrom(year, first, second);
    if (found) return found;
  }
  return null;
}

export function parseReceiptText(raw: string): ReceiptDraft {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .filter(Boolean);

  const text = lines.join('\n');
  if (!text.trim()) {
    return { total: null, totalReason: 'empty', merchant: null, date: null, currency: null, category: null, hasArabic: false, lines: [] };
  }

  const { total, reason } = pickTotal(lines);
  const merchant = pickMerchant(lines);
  const date = pickDate(text);
  const currency = CURRENCY_HINTS.find((hint) => hint.pattern.test(text))?.code ?? null;
  const category = detectCategory(merchant ?? '') ?? detectCategory(text);
  const hasArabic = /[\u0600-\u06FF]/.test(text);

  return {
    total,
    totalReason: total === null ? reason ?? 'no-total-line' : undefined,
    merchant,
    date,
    currency,
    category,
    hasArabic,
    lines,
  };
}
