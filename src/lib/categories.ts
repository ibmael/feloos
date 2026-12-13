import type { TKey } from '../i18n';
import { getScheme } from '../theme';

export type CategoryId =
  | 'food'
  | 'groceries'
  | 'transport'
  | 'fuel'
  | 'bills'
  | 'shopping'
  | 'entertainment'
  | 'health'
  | 'education'
  | 'rent'
  | 'installments'
  | 'other'
  | 'salary'
  | 'gift'
  | 'personTransfer'
  | 'unsortedIncome';

export interface Category {
  id: CategoryId;
  /** MaterialCommunityIcons glyph */
  icon: string;
  color: string;
  tint: string;
  /** Words that point at this category when parsing a sentence or a bank message. */
  en: string[];
  ar: string[];
  /** Income categories are excluded from spending reports. */
  income?: boolean;
}

export const CATEGORIES: Category[] = [
  {
    id: 'food', icon: 'silverware-fork-knife', color: '#0E7490', tint: '#E6F3F7',
    en: ['food', 'restaurant', 'lunch', 'dinner', 'breakfast', 'coffee', 'cafe', 'meal', 'burger', 'pizza', 'sushi', 'talabat', 'mcdonald', 'kfc', 'starbucks', 'shawarma', 'koshary'],
    ar: ['أكل', 'اكل', 'مطعم', 'مطاعم', 'غدا', 'غداء', 'عشا', 'عشاء', 'فطار', 'فطور', 'قهوة', 'كافيه', 'كافي', 'طلبات', 'شاورما', 'كشري', 'برجر', 'بيتزا'],
  },
  {
    id: 'groceries', icon: 'cart-outline', color: '#3D8FA8', tint: '#E8F2F6',
    en: ['groceries', 'grocery', 'supermarket', 'market', 'carrefour', 'seoudi', 'hyper', 'metro market', 'spar', 'bread', 'milk', 'vegetables'],
    ar: ['بقالة', 'بقاله', 'سوبرماركت', 'سوق', 'كارفور', 'سعودي', 'هايبر', 'خضار', 'فاكهة', 'عيش', 'لبن'],
  },
  {
    id: 'transport', icon: 'car-outline', color: '#5B7FD4', tint: '#ECF0FA',
    en: ['transport', 'uber', 'careem', 'taxi', 'bus', 'metro', 'tram', 'ride', 'parking', 'train'],
    ar: ['مواصلات', 'أوبر', 'اوبر', 'كريم', 'تاكسي', 'أتوبيس', 'اتوبيس', 'مترو', 'ترام', 'مشوار', 'جراج', 'قطر'],
  },
  {
    id: 'fuel', icon: 'gas-station-outline', color: '#D98B2B', tint: '#FBF1E4',
    en: ['fuel', 'petrol', 'gas', 'gasoline', 'diesel', 'benzene', 'total', 'shell', 'mobil', 'wataniya', 'petromin'],
    ar: ['بنزين', 'وقود', 'سولار', 'ديزل', 'توتال', 'شل', 'موبيل', 'وطنية', 'محطة'],
  },
  {
    id: 'bills', icon: 'flash-outline', color: '#7A6BD1', tint: '#F0EEFA',
    en: ['bill', 'bills', 'electricity', 'water', 'internet', 'phone', 'mobile', 'vodafone', 'orange', 'etisalat', 'we', 'stc', 'du', 'subscription', 'netflix', 'spotify', 'recharge', 'credit'],
    ar: ['فاتورة', 'فواتير', 'كهربا', 'كهرباء', 'مياه', 'نت', 'إنترنت', 'انترنت', 'تليفون', 'موبايل', 'فودافون', 'اورنج', 'اتصالات', 'وي', 'شحن', 'اشتراك', 'نتفليكس', 'سبوتيفاي'],
  },
  {
    id: 'shopping', icon: 'shopping-outline', color: '#C2607E', tint: '#F9EDF1',
    en: ['shopping', 'clothes', 'shoes', 'amazon', 'noon', 'zara', 'h&m', 'shein', 'gift', 'electronics', 'furniture', 'ikea'],
    ar: ['تسوق', 'هدوم', 'ملابس', 'جزمة', 'أمازون', 'امازون', 'نون', 'زارا', 'شي إن', 'إلكترونيات', 'أثاث', 'اثاث', 'هدية'],
  },
  {
    id: 'entertainment', icon: 'movie-open-outline', color: '#3F9E8C', tint: '#E9F5F2',
    en: ['entertainment', 'cinema', 'movie', 'game', 'games', 'playstation', 'steam', 'concert', 'tickets', 'bowling'],
    ar: ['ترفيه', 'سينما', 'فيلم', 'لعبة', 'ألعاب', 'العاب', 'بلايستيشن', 'ستيم', 'حفلة', 'تذاكر', 'بولينج'],
  },
  {
    id: 'health', icon: 'medical-bag', color: '#C2413C', tint: '#FBEDEC',
    en: ['health', 'pharmacy', 'doctor', 'hospital', 'medicine', 'clinic', 'dentist', 'lab', 'gym'],
    ar: ['صحة', 'صيدلية', 'دكتور', 'مستشفى', 'دوا', 'دواء', 'عيادة', 'أسنان', 'اسنان', 'تحاليل', 'جيم'],
  },
  {
    id: 'education', icon: 'school-outline', color: '#6B7B8C', tint: '#EFF2F5',
    en: ['education', 'course', 'book', 'books', 'school', 'university', 'udemy', 'coursera', 'training', 'tuition'],
    ar: ['تعليم', 'كورس', 'كتاب', 'كتب', 'مدرسة', 'جامعة', 'يوديمي', 'كورسيرا', 'تدريب', 'مصاريف دراسة'],
  },
  {
    id: 'rent', icon: 'home-outline', color: '#2F7E63', tint: '#E9F3EF',
    en: ['rent', 'housing', 'apartment', 'flat', 'landlord', 'maintenance', 'building'],
    ar: ['إيجار', 'ايجار', 'سكن', 'شقة', 'شقتي', 'صيانة', 'عقار'],
  },
  {
    id: 'installments', icon: 'calendar-clock', color: '#A0672C', tint: '#F7F0E7',
    en: ['installment', 'installments', 'instalment', 'loan', 'finance', 'emi', 'valU', 'souhoola', 'tabby', 'tamara'],
    ar: ['قسط', 'أقساط', 'اقساط', 'تقسيط', 'قرض', 'فيزا', 'فاليو', 'ساهولة', 'تابي', 'تمارا'],
  },
  {
    id: 'other', icon: 'dots-horizontal-circle-outline', color: '#8A98A5', tint: '#F1F4F6',
    en: ['other', 'misc', 'cash'],
    ar: ['أخرى', 'اخرى', 'متنوع', 'كاش'],
  },
  {
    id: 'salary', icon: 'cash-multiple', color: '#12805C', tint: '#E4F4EE', income: true,
    en: ['salary', 'payroll', 'income', 'wage', 'freelance', 'payment received', 'transfer in'],
    ar: ['راتب', 'مرتب', 'دخل', 'أجر', 'اجر', 'فريلانس', 'تحويل وارد'],
  },
  {
    id: 'gift', icon: 'gift-outline', color: '#9C7A3C', tint: '#F7F1E6', income: true,
    en: ['gift', 'bonus', 'refund', 'cashback'],
    ar: ['هدية', 'مكافأة', 'مكافاه', 'استرداد', 'كاش باك'],
  },
  { id: 'personTransfer', icon: 'account-arrow-left-outline', color: '#0E7490', tint: '#E6F3F7', income: true, en: [], ar: [] },
  { id: 'unsortedIncome', icon: 'tray-arrow-down', color: '#657787', tint: '#EFF2F5', income: true, en: [], ar: [] },
];

export const CATEGORY_MAP: Record<CategoryId, Category> = CATEGORIES.reduce(
  (acc, cat) => ({ ...acc, [cat.id]: cat }),
  {} as Record<CategoryId, Category>
);

export const SPEND_CATEGORIES = CATEGORIES.filter((c) => !c.income);
export const INCOME_CATEGORIES = CATEGORIES.filter((c) => c.income);

export function categoryLabelKey(id: CategoryId): TKey {
  return `cat.${id}` as TKey;
}

function mix(hex: string, target: string, ratio: number): string {
  const parse = (value: string) => [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16));
  const [r1, g1, b1] = parse(hex);
  const [r2, g2, b2] = parse(target);
  const blend = (a: number, b: number) => Math.round(a + (b - a) * ratio);
  const to = (v: number) => v.toString(16).padStart(2, '0');
  return `#${to(blend(r1, r2))}${to(blend(g1, g2))}${to(blend(b1, b2))}`;
}

export function categoryColor(id: CategoryId): string {
  const base = CATEGORY_MAP[id]?.color ?? '#8A98A5';
  // Lift the icon colour a little on dark so it stays readable.
  return getScheme() === 'dark' ? mix(base, '#FFFFFF', 0.18) : base;
}

export function categoryIcon(id: CategoryId): string {
  return CATEGORY_MAP[id]?.icon ?? 'dots-horizontal-circle-outline';
}

export function categoryTint(id: CategoryId): string {
  const base = CATEGORY_MAP[id]?.tint ?? '#F1F4F6';
  // On dark, the pale tint becomes a deep wash of the same hue.
  return getScheme() === 'dark' ? mix(base, '#0C1418', 0.86) : base;
}

/** Find a category mentioned in free text, in either language. */
export function detectCategory(text: string): CategoryId | null {
  const lower = ` ${text.toLowerCase()} `;
  let best: { id: CategoryId; score: number } | null = null;
  for (const cat of CATEGORIES) {
    for (const word of [...cat.en, ...cat.ar]) {
      const needle = word.toLowerCase();
      if (needle.length < 2) continue;
      if (lower.includes(needle)) {
        const score = needle.length;
        if (!best || score > best.score) best = { id: cat.id, score };
      }
    }
  }
  return best ? best.id : null;
}
