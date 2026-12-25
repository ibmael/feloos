import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { motionAllowed } from './motion';

/**
 * The guilloche rosette engraved on a banknote: one petal curve repeated with a small
 * turn each time, until the crossings make the moiré. Drawn once, on a 200 x 200 grid.
 */
const POINTS = 180;

function ring(inner: number, outer: number, petals: number, copies: number): string {
  const middle = (inner + outer) / 2;
  const swing = (outer - inner) / 2;
  let path = '';
  for (let copy = 0; copy < copies; copy += 1) {
    const phase = (copy / copies) * Math.PI * 2;
    for (let i = 0; i < POINTS; i += 1) {
      const angle = (i / POINTS) * Math.PI * 2;
      const r = middle + swing * Math.cos(petals * angle + phase);
      path += `${i ? 'L' : 'M'}${(100 + r * Math.cos(angle)).toFixed(1)} ${(100 + r * Math.sin(angle)).toFixed(1)}`;
    }
    path += 'Z';
  }
  return path;
}

const RINGS = [ring(66, 98, 12, 6), ring(36, 68, 8, 6), ring(12, 38, 6, 5)];

/** The rosettes already turned into place since the app opened. */
const turned = new Set<string>();

/** Turns into place once per launch for each `id`, then only turns with the scroll it is given. */
export function Rosette({ size, id, style, scrollY }: { size: number; id: string; style?: StyleProp<ViewStyle>; scrollY?: Animated.Value }) {
  const turn = useRef(new Animated.Value(turned.has(id) || !motionAllowed() ? 1 : 0)).current;
  useEffect(() => {
    turned.add(id);
    const animation = Animated.timing(turn, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [turn, id]);
  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[
        { position: 'absolute', width: size, height: size },
        style,
        {
          transform: [
            ...(scrollY && motionAllowed() ? [{ rotate: scrollY.interpolate({ inputRange: [-200, 0, 600], outputRange: ['-30deg', '0deg', '90deg'] }) }] : []),
            { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['-70deg', '0deg'] }) },
            { scale: turn.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] }) },
          ],
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {RINGS.map((d) => <Path key={d.length} d={d} stroke={colors.brandLine} strokeWidth={0.7} strokeOpacity={0.75} fill="none" />)}
      </Svg>
    </Animated.View>
  );
}

/** The mango panel. One per screen at most. */
export function BrandPanel({ id, rtl, children, style }: { id: string; rtl: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.panel, { backgroundColor: colors.brand }, style]}>
      {/* Away from the side the text starts on. */}
      <Rosette id={id} size={300} style={[{ top: -70 }, rtl ? { left: -110 } : { right: -110 }]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ panel: { borderRadius: 34, overflow: 'hidden' } });
