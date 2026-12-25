import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, radius } from '../theme';
import { motionAllowed } from './motion';

const WAVE = 12;
/** Two full waves, so the surface can slide by one and still cover the glass. */
const SURFACE = 'M0 6 Q25 -4 50 6 T100 6 T150 6 T200 6 V12 H0 Z';

/**
 * A glass that holds what is left of an amount. Full when nothing is spent, empty when
 * the limit is reached. The juice rises to its level once and settles.
 */
export function Glass({ left, color, children, style }: { left: number; color: string; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const level = Math.max(0, Math.min(1, Number.isFinite(left) ? left : 0));
  const [height, setHeight] = useState(0);
  const pour = useRef(new Animated.Value(motionAllowed() ? 0 : 1)).current;
  const measured = height > 0;
  useEffect(() => {
    if (!measured || !motionAllowed()) return;
    const animation = Animated.timing(pour, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => pour.setValue(1), 1300);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [measured, pour]);
  return (
    <View style={[styles.glass, { backgroundColor: colors.card }, style]} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
      {measured && level > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: height * (1 - level),
            height: height * level + WAVE,
            transform: [{ translateY: pour.interpolate({ inputRange: [0, 1], outputRange: [height * level, 0] }) }],
          }}
        >
          <Animated.View style={{ width: '200%', height: WAVE, transform: [{ translateX: pour.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] }) }] }}>
            <Svg width="100%" height={WAVE} viewBox="0 0 200 12" preserveAspectRatio="none">
              <Path d={SURFACE} fill={color} />
            </Svg>
          </Animated.View>
          <View style={{ flex: 1, marginTop: -1, backgroundColor: color }} />
        </Animated.View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ glass: { borderRadius: radius.lg, overflow: 'hidden' } });
