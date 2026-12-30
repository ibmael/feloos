import type { Lang } from '../i18n';

export type CurrencyCode = 'EGP' | 'SAR' | 'AED' | 'EUR';
export type CountryCode = 'EG' | 'SA' | 'AE' | 'DE';

export interface CurrencyMeta {
  code: CurrencyCode;
  country: CountryCode;
  flag: string;
  en: string;
  ar: string;
  symbol: string;
  /** Units of this currency per 1 EUR. Used only for cross-currency totals. */
  perEur: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  EGP: { code: 'EGP', country: 'EG', flag: '🇪🇬', en: 'Egyptian Pound', ar: 'الجنيه المصري', symbol: 'ج.م', perEur: 52.4 },
  SAR: { code: 'SAR', country: 'SA', flag: '🇸🇦', en: 'Saudi Riyal', ar: 'الريال السعودي', symbol: 'ر.س', perEur: 4.02 },
  AED: { code: 'AED', country: 'AE', flag: '🇦🇪', en: 'UAE Dirham', ar: 'الدرهم الإماراتي', symbol: 'د.إ', perEur: 3.93 },
  EUR: { code: 'EUR', country: 'DE', flag: '🇩🇪', en: 'Euro', ar: 'اليورو', symbol: '€', perEur: 1 },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[];
export const COUNTRIES: CountryCode[] = ['EG', 'SA', 'AE', 'DE'];

export function currencyForCountry(country: CountryCode): CurrencyCode {
  const found = CURRENCY_CODES.find((code) => CURRENCIES[code].country === country);
  return found ?? 'EGP';
}

/** Group thousands with a comma, keep up to `decimals` fraction digits. */
export function formatNumber(value: number, decimals = 2): string {
  const abs = Math.abs(value);
  const rounded = Number(abs.toFixed(decimals));
  const [whole, fraction] = rounded.toFixed(decimals).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const body = fraction && Number(fraction) > 0 ? `${grouped}.${fraction}` : grouped;
  return value < 0 && rounded > 0 ? `-${body}` : body;
}

export interface MoneyOptions {
  decimals?: number;
  /** Hide the currency marker (for compact chips). */
  bare?: boolean;
  signed?: boolean;
}

/** First-strong isolate: keeps a currency token's own letters in order inside any
 *  paragraph, so "ج.م" cannot be reordered by the surrounding right-to-left text. */
const isolate = (value: string) => `\u2068${value}\u2069`;

/** The currency as it is printed on its own, isolated the same way. */
export function currencyToken(currency: CurrencyCode, lang: Lang): string {
  return lang === 'ar' ? isolate(CURRENCIES[currency].symbol) : CURRENCIES[currency].code;
}

export function formatMoney(
  value: number,
  currency: CurrencyCode,
  lang: Lang,
  options: MoneyOptions = {}
): string {
  const { decimals, bare, signed } = options;
  const digits = decimals ?? (Number.isInteger(Number(value.toFixed(2))) ? 0 : 2);
  const sign = signed && value > 0 ? '+' : '';
  const number = `${sign}${formatNumber(value, digits)}`;
  if (bare) return number;
  // Kept left to right, or an Arabic line moves the sign to the far end of the digits.
  const placed = lang === 'ar' && /^[+-]/.test(number) ? `\u2066${number}\u2069` : number;
  const meta = CURRENCIES[currency];
  return lang === 'ar' ? `${placed} ${isolate(meta.symbol)}` : `${meta.code} ${number}`;
}

/** Convert between any two supported currencies through EUR. */
export function convert(value: number, from: CurrencyCode, to: CurrencyCode): number {
  if (from === to) return value;
  const eur = value / CURRENCIES[from].perEur;
  return eur * CURRENCIES[to].perEur;
}

export function rateLine(from: CurrencyCode, to: CurrencyCode): number {
  return convert(1, from, to);
}

/** Parse "1,250.50", "1.250,50", "12,5" or Arabic-Indic digits into a number. */
export function parseAmount(raw: string): number | null {
  const normalized = raw
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[\u066C\u060C]/g, ',')
    .replace(/[٫]/g, '.')
    .replace(/(\d)\s(?=\d{3}(?!\d))/g, '$1');
  const match = normalized.match(/-?\d[\d.,]*/);
  if (!match) return null;
  const digits = match[0].replace(/[.,]+$/, '');
  // The last separator holds the decimals, unless what follows it is a group of thousands.
  const cut = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'));
  const mark = digits[cut];
  const thousands = mark === ',' ? /^-?\d{1,3}(,\d{3})+$/.test(digits) : digits.indexOf('.') !== cut && !digits.includes(',');
  const plain = cut < 0 || thousands ? digits.replace(/[.,]/g, '') : `${digits.slice(0, cut).replace(/[.,]/g, '')}.${digits.slice(cut + 1)}`;
  const value = Number(plain);
  return Number.isFinite(value) ? value : null;
}

/**
 * An amount while it is being typed: Arabic digits and separators become plain ones,
 * and anything past 8 digits and 2 decimals is refused by keeping what was there.
 */
export function typedAmount(next: string, before: string): string {
  const plain = next
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[,٫]/g, '.')
    .replace(/[^\d.]/g, '')
    .replace(/^\./, '0.')
    .replace(/^0+(?=\d)/, '');
  return plain === '' || /^\d{1,8}(\.\d{0,2})?$/.test(plain) ? plain : before;
}
