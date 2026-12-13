/**
 * Design tokens for Feloos.
 * Calm, card-based visual language: soft off-white canvas, white cards with
 * hairline borders, one teal accent, generous spacing.
 */
import { Platform, TextStyle } from 'react-native';

export type Lang = 'en' | 'ar';

export const colors = {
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
  primarySoft: '#E6F3F7',
  primaryFaint: '#F1F8FA',
  positive: '#12805C',
  positiveSoft: '#E4F4EE',
  warn: '#B7791F',
  warnSoft: '#FCF3E3',
  danger: '#C2413C',
  dangerSoft: '#FBEDEC',
  white: '#FFFFFF',
  overlay: 'rgba(10, 24, 32, 0.42)',
} as const;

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
