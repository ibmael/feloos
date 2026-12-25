import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme';
import { playSplashSound } from '../lib/splashSound';
import { useStore } from '../store';
import { MARK_PATH, MARK_STROKE } from './BrandMark';
import { motionAllowed } from './motion';
import { Text } from './ui';
import { WAVE, Water } from './Water';

/** Same width as `imageWidth` in app.json, so the system splash hands over in place. */
const MARK = 132;
const COIN_SIZE = 84;
/** How far down the screen the water settles. */
const SEA_LEVEL = 0.63;

const RISE_AT = 250;
const RISE_MS = 1250;
const NAME_AT = 620;
const COIN_AT = 1000;
const FALL_MS = 500;
/** The coin meets the water. `scripts/splash-sound.py` is cut to this moment. */
const IMPACT_AT = COIN_AT + FALL_MS;
const FLOAT_MS = 1000;
const SETTLED_MS = IMPACT_AT + FLOAT_MS + 40;
const LIFT_MS = 520;

/** Where the drops thrown up by the coin land, in points from its centre, and how high they go. */
const DROPS = [
  { x: -74, up: 58, size: 9 },
  { x: -44, up: 96, size: 13 },
  { x: -14, up: 72, size: 7 },
  { x: 30, up: 108, size: 10 },
  { x: 62, up: 66, size: 12 },
  { x: 88, up: 40, size: 7 },
];

/** The unlit letter on the brand colour: what the system splash shows, too. */
export function SplashBase() {
  return (
    <View style={[styles.fill, { backgroundColor: colors.brand }]}>
      <StatusBar style="dark" />
      <Letter />
    </View>
  );
}

function Letter() {
  return (
    <Svg width={MARK} height={MARK} viewBox="0 0 100 100">
      <Path d={MARK_PATH} stroke={colors.onBrand} strokeOpacity={0.16} strokeWidth={MARK_STROKE} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/**
 * The launch screen. Petrol water rises over the mango, the name comes up above it, and a
 * coin drops in, goes under and stays afloat. The water is still by the end, so with
 * `leaving` the same picture is drawn finished and lifts away from the app behind it.
 */
export function Splash({ leaving = false, onGone }: { leaving?: boolean; onGone?: () => void }) {
  const { t, lang, state } = useStore();
  const { width, height } = useWindowDimensions();
  const start = leaving || !motionAllowed() ? 1 : 0;
  const rise = useRef(new Animated.Value(start)).current;
  const drift = useRef(new Animated.Value(start)).current;
  const fall = useRef(new Animated.Value(start)).current;
  const float = useRef(new Animated.Value(start)).current;
  const drops = useRef(new Animated.Value(start)).current;
  const name = useRef(new Animated.Value(start)).current;
  const credit = useRef(new Animated.Value(start)).current;
  const lift = useRef(new Animated.Value(0)).current;
  const gone = useRef(onGone);
  gone.current = onGone;
  const audible = useRef(state.settings.startSound !== false).current;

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
    // The sound belongs to the movement: without one the other makes no sense.
    if (!motionAllowed()) return;
    const run = (value: Animated.Value, delay: number, duration: number, easing: (x: number) => number) =>
      Animated.timing(value, { toValue: 1, delay, duration, easing, useNativeDriver: true });
    const enter = Animated.parallel([
      run(rise, RISE_AT, RISE_MS, Easing.out(Easing.cubic)),
      run(drift, 0, IMPACT_AT + FLOAT_MS, Easing.out(Easing.quad)),
      run(name, NAME_AT, 480, Easing.out(Easing.cubic)),
      run(fall, COIN_AT, FALL_MS, Easing.in(Easing.quad)),
      run(float, IMPACT_AT, FLOAT_MS, Easing.linear),
      run(drops, IMPACT_AT, 620, Easing.linear),
      run(credit, IMPACT_AT + 150, 420, Easing.out(Easing.cubic)),
    ]);
    enter.start();
    if (audible) playSplashSound();
    const settle = setTimeout(() => [rise, drift, name, fall, float, drops, credit].forEach((value) => value.setValue(1)), SETTLED_MS);
    return () => {
      clearTimeout(settle);
      enter.stop();
    };
  }, [leaving, audible, rise, drift, name, fall, float, drops, credit, lift]);

  const sea = height * SEA_LEVEL;
  const nameSize = Math.min(118, width * (lang === 'ar' ? 0.25 : 0.2));
  const nameBlock = nameSize * 1.35 + 28;
  const arrive = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[
        StyleSheet.absoluteFill,
        styles.shutter,
        { backgroundColor: colors.brand },
        leaving && styles.shutterEdge,
        { transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -height - 60] }) }] },
      ]}
    >
      <StatusBar style="dark" />
      {/* The letter of the system splash makes way for the name. */}
      <Animated.View style={[styles.centre, { opacity: name.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] }) }]}>
        <Letter />
      </Animated.View>

      <Animated.View style={[styles.words, { top: Math.max(56, (sea - COIN_SIZE / 2 - nameBlock) / 2) }, arrive(name)]}>
        <Text weight="bold" size={nameSize} color={colors.onBrand} align="center">
          {t('appName')}
        </Text>
        <Text size={16} color={colors.onBrand} align="center">
          {t('appTag')}
        </Text>
      </Animated.View>

      <Animated.View
        style={{
          position: 'absolute',
          top: sea,
          left: 0,
          right: 0,
          bottom: 0,
          transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [height - sea + WAVE * 2, 0] }) }],
        }}
      >
        <Water color={colors.brandLine} width={width} drift={drift} turns={-1} top={-WAVE * 1.35} />
        <View style={[styles.deep, { top: -WAVE * 0.36 - 1, backgroundColor: colors.brandLine }]} />

        {DROPS.map((drop) => (
          <Animated.View
            key={drop.x}
            style={{
              position: 'absolute',
              top: 0,
              left: width / 2 - drop.size / 2,
              width: drop.size,
              height: drop.size,
              borderRadius: drop.size / 2,
              backgroundColor: colors.onBrand,
              opacity: drops.interpolate({ inputRange: [0, 0.02, 0.98, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: drops.interpolate({ inputRange: [0, 1], outputRange: [drop.x * 0.3, drop.x] }) },
                { translateY: drops.interpolate({ inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], outputRange: [0, -0.51, -0.84, -0.99, -0.96, -0.64, 0.12].map((part) => part * drop.up) }) },
              ],
            }}
          />
        ))}

        {/* Between the two bands of water, so the near one hides its lower edge. */}
        <Animated.View
          style={[
            styles.coin,
            {
              left: width / 2 - COIN_SIZE / 2,
              backgroundColor: colors.coin,
              // It rides on the water, which starts below the screen, so it stays hidden until it falls.
              opacity: fall.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 1, 1] }),
              transform: [
                { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [-sea - COIN_SIZE * 2, 0] }) },
                { translateY: float.interpolate({ inputRange: [0, 0.16, 0.45, 0.72, 1], outputRange: [0, COIN_SIZE * 0.85, -14, 6, 0] }) },
                { rotate: float.interpolate({ inputRange: [0, 0.3, 0.6, 0.82, 1], outputRange: ['-24deg', '14deg', '-9deg', '4deg', '0deg'] }) },
              ],
            },
          ]}
        >
          <View style={[styles.coinRing, { borderColor: colors.coinEdge }]} />
        </Animated.View>

        <Water color={colors.onBrand} width={width} drift={drift} turns={1} top={-WAVE / 2} />
        <View style={[styles.deep, { top: WAVE / 2 - 1, backgroundColor: colors.onBrand }]} />
      </Animated.View>

      <Animated.View style={[styles.credit, arrive(credit)]}>
        <Text size={13} color={colors.onBrandSoft} align="center">
          {t('madeBy')}
        </Text>
        <Text weight="bold" size={21} color={colors.brand} align="center">
          {t('author')}
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shutter: { zIndex: 30, elevation: 30, overflow: 'hidden' },
  shutterEdge: { borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  centre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  deep: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  coin: { position: 'absolute', top: -COIN_SIZE * 0.68, width: COIN_SIZE, height: COIN_SIZE, borderRadius: COIN_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  coinRing: { width: '72%', height: '72%', borderRadius: 999, borderWidth: 4 },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  credit: { position: 'absolute', bottom: 56, left: 0, right: 0, alignItems: 'center' },
});
