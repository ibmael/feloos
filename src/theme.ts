/**
 * Design tokens for Feloos.
 * The look comes from Egyptian banknotes and juice shops: a mango panel engraved with
 * a banknote rosette, petrol ink, a guava coin, and categories in fruit-bright discs.
 * Neutrals are warm and tints are pale mango; green only ever means money coming in.
 * One mango panel per screen at most; everything around it stays flat and quiet.
 */
import { Platform, TextStyle } from 'react-native';

export type Lang = 'en' | 'ar';

export type Scheme = 'light' | 'dark';

export interface Palette {
  canvas: string;
  card: string;
  cardMuted: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkSoft: string;
  muted: string;
  faint: string;
  primary: string;
  primaryDark: string;
  /** Fill for primary buttons: deep enough for white text in both themes. */
  primaryButton: string;
  primarySoft: string;
  primaryFaint: string;
  positive: string;
  positiveSoft: string;
  warn: string;
  warnSoft: string;
  danger: string;
  dangerSoft: string;
  white: string;
  /** Text and icons on `primaryButton`. */
  onPrimary: string;
  /** Chart columns that are not the one being looked at. */
  barIdle: string;
  /** Mango: the launch screen, the lock and the balance panel. Petrol ink sits on it. */
  brand: string;
  onBrand: string;
  onBrandMuted: string;
  onBrandDanger: string;
  /** A lighter patch of the panel, behind its small buttons. */
  onBrandSoft: string;
  /** The engraved rosette on a brand panel. */
  brandLine: string;
  /** The coin in the mark, and the microphone. */
  coin: string;
  coinEdge: string;
  /** The floating tab bar. */
  bar: string;
  onBar: string;
  overlay: string;
}

const PETROL = '#0A2E2F';
const MANGO = '#FFC42E';

/** What does not change with the theme: the mango panel and the coin. */
const brand = {
  white: '#FFFFFF',
  brand: MANGO,
  onBrand: PETROL,
  onBrandMuted: '#5F4300',
  onBrandDanger: '#9E1B10',
  onBrandSoft: '#FFDF8F',
  brandLine: '#F09A00',
  coin: '#F2503F',
  coinEdge: '#B32A1C',
};

export const lightPalette: Palette = {
  ...brand,
  canvas: '#F7F5F0',
  card: '#FFFFFF',
  cardMuted: '#F8F6F1',
  border: '#ECE7DC',
  borderStrong: '#D6CEBE',
  ink: PETROL,
  inkSoft: '#334445',
  muted: '#5B6464',
  faint: '#636B6A',
  primary: PETROL,
  primaryDark: '#051C1D',
  primaryButton: PETROL,
  onPrimary: '#FFFFFF',
  primarySoft: '#FFE6A6',
  primaryFaint: '#FFF3D4',
  positive: '#0A7A4F',
  positiveSoft: '#EEF3E4',
  warn: '#8F5400',
  warnSoft: '#FFEFC7',
  danger: '#C52E22',
  dangerSoft: '#FFE5E0',
  barIdle: '#F3DFAE',
  bar: PETROL,
  onBar: '#D8D2C4',
  overlay: 'rgba(6, 30, 31, 0.5)',
};

/** Deep petrol instead of black, so the mango still looks fresh at night. */
export const darkPalette: Palette = {
  ...brand,
  canvas: '#0B1C1E',
  card: '#15292B',
  cardMuted: '#102224',
  border: '#25393B',
  borderStrong: '#425658',
  ink: '#FBF8F1',
  inkSoft: '#DDD9CF',
  muted: '#B7B4AA',
  faint: '#A6A399',
  primary: '#FFCB4D',
  primaryDark: '#E5AC20',
  primaryButton: MANGO,
  onPrimary: PETROL,
  primarySoft: '#453B1E',
  primaryFaint: '#2C2E24',
  positive: '#56D8A0',
  positiveSoft: '#1B352D',
  warn: '#FFB057',
  warnSoft: '#3A3113',
  danger: '#FF8E80',
  dangerSoft: '#43231F',
  barIdle: '#544D35',
  bar: '#1D3436',
  onBar: '#D8D2C4',
  overlay: 'rgba(1, 14, 15, 0.7)',
};

let activeScheme: Scheme = 'light';

export function getScheme(): Scheme {
  return activeScheme;
}

export function setScheme(scheme: Scheme): void {
  activeScheme = scheme;
}

/**
 * Colours resolve at property access, so a component that renders after a theme
 * change gets the new palette without rebuilding every style by hand.
 */
export const colors = new Proxy({} as Palette, {
  get(_target, prop: string) {
    return (activeScheme === 'dark' ? darkPalette : lightPalette)[prop as keyof Palette];
  },
}) as Palette;

/**
 * Style sheets are created once per theme and cached. Wrap module-level
 * `StyleSheet.create({...})` calls so their colours follow the active theme.
 */
export function themedStyles<T extends Record<string, unknown>>(factory: () => T): T {
  let cache: { scheme: Scheme; value: T } | null = null;
  return new Proxy({} as T, {
    get(_target, prop: string) {
      if (!cache || cache.scheme !== activeScheme) {
        cache = { scheme: activeScheme, value: factory() };
      }
      return cache.value[prop as keyof T];
    },
  }) as T;
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 26,
  xl: 34,
  pill: 999,
} as const;

/** Only for what floats: the tab bar, the microphone, toasts and the segment thumb. */
export const shadow = Platform.select({
  ios: { shadowColor: '#062324', shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 4 },
  default: { boxShadow: '0 8px 22px rgba(6,35,36,0.16)' } as object,
}) as object;

/** One family for both languages, so Arabic and English numbers share a drawing. */
const families = {
  regular: 'Alexandria_400Regular',
  medium: 'Alexandria_500Medium',
  semibold: 'Alexandria_600SemiBold',
  bold: 'Alexandria_800ExtraBold',
};

export type Weight = keyof typeof families;

export function family(weight: Weight = 'regular'): string {
  return families[weight];
}

/** Type scale. Sizes stay the same across languages; Arabic gets a touch more leading. */
export function type(lang: Lang, weight: Weight = 'regular', size = 15): TextStyle {
  return {
    fontFamily: family(weight),
    fontSize: size,
    lineHeight: Math.round(size * (lang === 'ar' ? 1.5 : 1.35)),
    color: colors.ink,
  };
}

export const amountSize = { hero: 38, large: 26, medium: 18, row: 15 } as const;
