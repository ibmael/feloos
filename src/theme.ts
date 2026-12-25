/**
 * Design tokens for Feloos.
 * Calm, card-based visual language: soft off-white canvas, white cards with
 * hairline borders, one teal accent, generous spacing. One deep teal brand panel per
 * screen at most, with a gold coin as its only bright note.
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
  /** Chart columns that are not the one being looked at. */
  barIdle: string;
  /** The launch screen, the lock and the balance panel. White text sits on it. */
  brand: string;
  onBrandMuted: string;
  onBrandDanger: string;
  /** The coin in the mark, and the one main action on a brand panel. */
  coin: string;
  coinEdge: string;
  onCoin: string;
  overlay: string;
}

/** Off-white canvas, white cards, one teal accent. */
export const lightPalette: Palette = {
  canvas: '#F5F7F9',
  card: '#FFFFFF',
  cardMuted: '#FAFBFC',
  border: '#EAEFF3',
  borderStrong: '#DCE4EA',
  ink: '#0F1A22',
  inkSoft: '#3D4C57',
  muted: '#6C7C89',
  faint: '#9BA8B3',
  primary: '#0E7490',
  primaryDark: '#0A5A72',
  primaryButton: '#0E7490',
  primarySoft: '#E6F3F7',
  primaryFaint: '#F1F8FA',
  positive: '#12805C',
  positiveSoft: '#E4F4EE',
  warn: '#B7791F',
  warnSoft: '#FCF3E3',
  danger: '#C2413C',
  dangerSoft: '#FBEDEC',
  white: '#FFFFFF',
  barIdle: '#A9CBD6',
  brand: '#0B4F60',
  onBrandMuted: '#B5D5DD',
  onBrandDanger: '#FFB9B2',
  coin: '#F4B740',
  coinEdge: '#C98A17',
  onCoin: '#2B1D00',
  overlay: 'rgba(10, 24, 32, 0.42)',
};

/**
 * A calm near-black canvas with cards a shade above it. The teal is lifted so it
 * keeps its contrast on dark, and text sits at two clear levels.
 */
export const darkPalette: Palette = {
  canvas: '#0C1418',
  card: '#141F25',
  cardMuted: '#111A1F',
  border: '#23323B',
  borderStrong: '#2E4049',
  ink: '#EAF1F5',
  inkSoft: '#C2D0D8',
  muted: '#8CA0AB',
  faint: '#6B7F8A',
  primary: '#3FB6D4',
  primaryDark: '#2A93AD',
  primaryButton: '#1F7E95',
  primarySoft: '#123039',
  primaryFaint: '#0F252C',
  positive: '#3FBF92',
  positiveSoft: '#10281F',
  warn: '#E0A93F',
  warnSoft: '#2A2213',
  danger: '#F0786F',
  dangerSoft: '#2C1614',
  white: '#FFFFFF',
  barIdle: '#2C5663',
  brand: '#0D4351',
  onBrandMuted: '#A9C9D2',
  onBrandDanger: '#FFB9B2',
  coin: '#F4B740',
  coinEdge: '#C98A17',
  onCoin: '#2B1D00',
  overlay: 'rgba(0, 0, 0, 0.6)',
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
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const shadow = Platform.select({
  ios: {
    shadowColor: '#0B2A3A',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
  },
  android: { elevation: 2 },
  default: { boxShadow: '0 4px 18px rgba(11,42,58,0.06)' } as object,
}) as object;

const enFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
};

const arFamily = {
  regular: 'Cairo_400Regular',
  medium: 'Cairo_500Medium',
  semibold: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
};

export type Weight = keyof typeof enFamily;

export function family(lang: Lang, weight: Weight = 'regular'): string {
  return (lang === 'ar' ? arFamily : enFamily)[weight];
}

/** Type scale. Sizes stay the same across languages; Arabic gets a touch more leading. */
export function type(lang: Lang, weight: Weight = 'regular', size = 15): TextStyle {
  return {
    fontFamily: family(lang, weight),
    fontSize: size,
    lineHeight: Math.round(size * (lang === 'ar' ? 1.55 : 1.35)),
    color: colors.ink,
  };
}

export const amountSize = { hero: 38, large: 26, medium: 18, row: 15 } as const;
