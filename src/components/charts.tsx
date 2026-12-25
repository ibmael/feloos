import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from './Icon';
import { GrowBar, useReveal } from './motion';
import { colors, spacing } from '../theme';
import { Text, useLayout, type IconName } from './ui';

export interface Slice {
  value: number;
  color: string;
}

export function Donut({
  slices,
  size = 160,
  thickness = 18,
  centerLabel,
  centerValue,
}: {
  slices: Slice[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0);
  const radiusOuter = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radiusOuter;
  let offset = 0;
  // One sweep around the ring: each slice is drawn as the sweep reaches it.
  const swept = useReveal(800) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radiusOuter}
          stroke={colors.border}
          strokeWidth={thickness}
          fill="none"
        />
        {total > 0
          ? slices.map((slice, index) => {
              const length = (slice.value / total) * circumference;
              const drawn = Math.min(Math.max(length - 2, 0), Math.max(swept - offset, 0));
              const element = (
                <Circle
                  key={index}
                  cx={size / 2}
                  cy={size / 2}
                  r={radiusOuter}
                  stroke={slice.color}
                  strokeWidth={thickness}
                  strokeDasharray={`${drawn} ${circumference - drawn}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  fill="none"
                />
              );
              offset += length;
              return element;
            })
          : null}
      </Svg>
      </View>
      <View style={{ alignItems: 'center' }}>
        {centerValue ? (
          <Text weight="bold" size={20} align="center">
            {centerValue}
          </Text>
        ) : null}
        {centerLabel ? (
          <Text size={12} color={colors.muted} align="center">
            {centerLabel}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export interface Share {
  key: string;
  value: number;
  color: string;
  icon: IconName;
}

/** The whole period as one bar, cut into its categories. Wide pieces carry their icon. */
export function ShareStrip({ shares, height = 60 }: { shares: Share[]; height?: number }) {
  const { row, isRTL } = useLayout();
  const total = shares.reduce((sum, share) => sum + share.value, 0);
  const swept = useReveal(800);
  if (total <= 0) return null;
  return (
    <View style={{ height, borderRadius: 20, overflow: 'hidden' }}>
      <View style={{ height, width: `${swept * 100}%`, alignSelf: isRTL ? 'flex-end' : 'flex-start', flexDirection: row, gap: 3 }}>
        {shares.map((share) => (
          <View key={share.key} style={{ flex: share.value / total, minWidth: 4, backgroundColor: share.color, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {share.value / total > 0.1 ? <Icon name={share.icon} weight="duotone" size={24} color={colors.white} /> : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export interface BarDatum {
  label: string;
  value: number;
}

export function Bars({
  data,
  height = 110,
  color = colors.primary,
  mutedColor = colors.barIdle,
  formatPeak,
}: {
  data: BarDatum[];
  height?: number;
  color?: string;
  mutedColor?: string;
  /** Writes the value over the tallest column. */
  formatPeak?: (value: number) => string;
}) {
  const { row } = useLayout();
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <View>
      <View style={{ flexDirection: row, alignItems: 'flex-end', height, gap: 6 }}>
        {data.map((datum, index) => {
          const ratio = datum.value / max;
          const isPeak = datum.value === max && max > 0;
          return (
            <View key={`${datum.label}-${index}`} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              {isPeak && formatPeak ? <Text size={12} weight="semibold" align="center" numberOfLines={1} style={{ marginBottom: 4 }}>{formatPeak(datum.value)}</Text> : null}
              <GrowBar
                delay={index * 40}
                style={{
                  width: '100%',
                  maxWidth: 46,
                  height: Math.max(ratio * (formatPeak ? height - 24 : height), 3),
                  borderTopLeftRadius: 12,
                  borderTopRightRadius: 12,
                  borderBottomLeftRadius: 3,
                  borderBottomRightRadius: 3,
                  backgroundColor: isPeak ? color : mutedColor,
                }}
              />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: row, marginTop: spacing.sm, gap: 6 }}>
        {data.map((datum, index) => (
          <View key={`${datum.label}-label-${index}`} style={{ flex: 1, alignItems: 'center' }}>
            <Text size={12} color={colors.muted} align="center" numberOfLines={1}>
              {datum.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
