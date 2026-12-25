import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../theme';

/**
 * The Feloos mark: the letter ف, with a coin for its dot. It is one continuous
 * stroke on a 100 x 100 grid, so the launch screen can draw it like handwriting.
 * The PNG icons in /assets are rendered from the same numbers.
 */
export const MARK_PATH = 'M78 62 H66 A12 12 0 1 1 78 50 V66 Q78 80 64 80 H34 Q20 80 20 66 V58';
/** Slightly longer than the path itself, so a full offset hides all of it. */
export const MARK_LENGTH = 176;
export const MARK_STROKE = 9.5;
export const COIN = { cx: 66, cy: 21, r: 8.5 } as const;

export function Coin() {
  return (
    <>
      <Circle cx={COIN.cx} cy={COIN.cy} r={COIN.r} fill={colors.coin} />
      <Circle cx={COIN.cx} cy={COIN.cy} r={COIN.r - 2.6} fill="none" stroke={colors.coinEdge} strokeWidth={1.4} />
    </>
  );
}

export function BrandMark({ size = 96, color = colors.white }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d={MARK_PATH} stroke={color} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Coin />
    </Svg>
  );
}
