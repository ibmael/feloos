import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../theme';
import { useStore } from '../store';
import { COIN, MARK_LENGTH, MARK_PATH, MARK_STROKE } from './BrandMark';
import { motionAllowed } from './motion';
import { Text } from './ui';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Same width as `imageWidth` in app.json, so the system splash hands over in place. */
const MARK = 132;
const UNIT = MARK / 100;
const COIN_SIZE = COIN.r * 2 * UNIT;

const DRAW_MS = 720;
const DROP_AT = 480;
const DROP_MS = 760;
/** Easing.bounce first touches the ground at 1 / 2.75 of its duration. */
const IMPACT_AT = DROP_AT + DROP_MS / 2.75;
const SETTLED_MS = 1700;
const LIFT_MS = 520;

/** The unlit letter on the brand colour: what the system splash shows, too. */
export function SplashBase({ children }: { children?: React.ReactNode }) {
  return (
    <View style={[styles.fill, { backgroundColor: colors.brand }]}>
      <StatusBar style="light" />
      <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
        <Path d={MARK_PATH} stroke={colors.white} strokeOpacity={0.16} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
      {children}
    </View>
  );
}

/**
 * The launch screen. The letter ف is written in one stroke, a coin drops from the
 * top of the screen and lands as its dot, and the name follows. With `leaving` it
 * is drawn finished and lifts away like a shutter from the app behind it.
 */
export function Splash({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  const { t } = useStore();
  const { height } = useWindowDimensions();
  const start = leaving || !motionAllowed() ? 1 : 0;
  const draw = useRef(new Animated.Value(start)).current;
  const drop = useRef(new Animated.Value(start)).current;
  const spin = useRef(new Animated.Value(start)).current;
  const ripple = useRef(new Animated.Value(start)).current;
  const words = useRef(new Animated.Value(start)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const gone = useRef(onGone);
  gone.current = onGone;

  useEffect(() => {
    if (leaving) {
      if (!motionAllowed()) {
        gone.current?.();
        return;
      }
      const exit = Animated.timing(lift, { toValue: 1, duration: LIFT_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
      exit.start();
      // A timer, not the animation callback, so a dropped animation cannot leave
      // the shutter covering the app.
      const done = setTimeout(() => gone.current?.(), LIFT_MS + 40);
      return () => {
        clearTimeout(done);
        exit.stop();
      };
    }
    if (!motionAllowed()) return;
    const enter = Animated.parallel([
      // An SVG prop, so this one runs on the JS thread; the rest are native.
      Animated.timing(draw, { toValue: 1, duration: DRAW_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
      Animated.timing(drop, { toValue: 1, delay: DROP_AT, duration: DROP_MS, easing: Easing.bounce, useNativeDriver: true }),
      Animated.timing(spin, { toValue: 1, delay: DROP_AT, duration: DROP_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(ripple, { toValue: 1, delay: IMPACT_AT, duration: 640, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(words, { toValue: 1, delay: IMPACT_AT + 80, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]);
    enter.start();
    const settle = setTimeout(() => [draw, drop, spin, ripple, words].forEach((value) => value.setValue(1)), SETTLED_MS);
    return () => {
      clearTimeout(settle);
      enter.stop();
    };
  }, [leaving, draw, drop, spin, ripple, words, lift]);

  const coinPlace = {
    left: COIN.cx * UNIT - COIN_SIZE / 2,
    top: COIN.cy * UNIT - COIN_SIZE / 2,
    width: COIN_SIZE,
    height: COIN_SIZE,
    borderRadius: COIN_SIZE / 2,
  };

  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        styles.shutter,
        leaving && styles.shutterEdge,
        { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -height - 60] }) }] },
      ]}
    >
      <SplashBase>
        <View style={styles.centre} pointerEvents="none">
          <View style={{ width: MARK, height: MARK }}>
            <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
              <AnimatedPath
                d={MARK_PATH}
                stroke={colors.white}
                strokeWidth={MARK_STROKE}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                strokeDasharray={[MARK_LENGTH, MARK_LENGTH]}
                strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [MARK_LENGTH, 0] })}
              />
            </Svg>
            <Animated.View
              style={[
                styles.ripple,
                coinPlace,
                {
                  opacity: ripple.interpolate({ inputRange: [0, 0.01, 1], outputRange: [0, 0.7, 0] }),
                  transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1, 4.2] }) }],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.coin,
                coinPlace,
                {
                  backgroundColor: colors.coin,
                  transform: [
                    { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-height / 2 - MARK, 0] }) },
                    // Narrowing and widening reads as the coin turning over as it falls.
                    { scaleX: spin.interpolate({ inputRange: [0, 0.2, 0.4, 0.6, 0.8, 1], outputRange: [1, 0.12, 1, 0.12, 1, 1] }) },
                  ],
                },
              ]}
            >
              <View style={[styles.coinRing, { borderColor: colors.coinEdge }]} />
            </Animated.View>
          </View>
        </View>

        <Animated.View
          style={[
            styles.words,
            { top: height / 2 + MARK / 2 + spacing.lg },
            { opacity: words, transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] },
          ]}
        >
          <Text weight="bold" size={34} color={colors.white} align="center">
            {t('appName')}
          </Text>
          <Text size={14} color={colors.onBrandMuted} align="center">
            {t('appTag')}
          </Text>
        </Animated.View>
        <Text size={12} color={colors.onBrandMuted} align="center" style={styles.credit}>
          Made by Ibrahim Mahmoud Elghandour
        </Text>
      </SplashBase>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shutter: { zIndex: 30, elevation: 30 },
  shutterEdge: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' },
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  coin: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  coinRing: { width: '69%', height: '69%', borderRadius: 999, borderWidth: 1.8 },
  ripple: { position: 'absolute', borderWidth: 1.5, borderColor: '#FFFFFF' },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  credit: { position: 'absolute', bottom: 56, left: 0, right: 0 },
});
