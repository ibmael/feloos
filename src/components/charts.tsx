import React from 'react';
import { View } from 'react-native';
import { useEffect } from 'react';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { motionAllowed } from './motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** One arc that grows to its share instead of snapping into place. */
function SliceArc({
  radius,
  center,
  thickness,
  color,
  length,
  offset,
  circumference,
  sweep,
}: {
  radius: number;
  center: number;
  thickness: number;
  color: string;
  length: number;
  offset: number;
  circumference: number;
  sweep: { value: number };
}) {
  const animatedProps = useAnimatedProps(() => {
    const drawn = Math.max(length * sweep.value - 2, 0);
    return {
      strokeDasharray: [drawn, Math.max(circumference - drawn, 0)],
      strokeDashoffset: -offset,
    } as never;
  });
  return (
    <AnimatedCircle
      cx={center}
      cy={center}
      r={radius}
      stroke={color}
      strokeWidth={thickness}
      strokeLinecap="round"
      fill="none"
      animatedProps={animatedProps}
    />
  );
}
import { colors, radius, spacing } from '../theme';
import { Text } from './ui';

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
  const sweep = useSharedValue(motionAllowed() ? 0 : 1);

  useEffect(() => {
    if (!motionAllowed()) {
      sweep.value = 1;
      return;
    }
    sweep.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) });
  }, [sweep]);

  let offset = 0;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="1" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0.6" />
          </LinearGradient>
        </Defs>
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
              const element = (
                <SliceArc
                  key={index}
                  radius={radiusOuter}
                  center={size / 2}
                  thickness={thickness}
                  color={slice.color}
                  length={length}
                  offset={offset}
                  circumference={circumference}
                  sweep={sweep}
                />
              );
              offset += length;
              return element;
            })
          : null}
      </Svg>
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
  mutedColor = colors.primarySoft,
}: {
  data: BarDatum[];
  height?: number;
  color?: string;
  mutedColor?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 6 }}>
        {data.map((datum, index) => {
          const ratio = datum.value / max;
          const isPeak = datum.value === max && max > 0;
          return (
            <View key={`${datum.label}-${index}`} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}>
              <View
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
      <View style={{ flexDirection: 'row', marginTop: spacing.sm, gap: 6 }}>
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
