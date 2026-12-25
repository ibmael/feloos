import React from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { GrowBar, useReveal } from './motion';
import { colors, radius, spacing } from '../theme';
import { Text, useLayout } from './ui';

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
          <Text size={11} color={colors.muted} align="center">
            {centerLabel}
          </Text>
        ) : null}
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
}: {
  data: BarDatum[];
  height?: number;
  color?: string;
  mutedColor?: string;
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
              <GrowBar
                delay={index * 40}
                style={{
                  width: '100%',
                  maxWidth: 34,
                  height: Math.max(ratio * height, 3),
                  borderRadius: radius.sm,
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
            <Text size={10} color={colors.faint} align="center" numberOfLines={1}>
              {datum.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}
