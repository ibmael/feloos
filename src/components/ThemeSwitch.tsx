import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, darkPalette, getScheme, lightPalette, type Scheme } from '../theme';
import { useStore } from '../store';
import { motionAllowed } from './motion';
import { IconButton } from './ui';

const COVER_MS = 380;
const CLEAR_MS = 280;
const DOT = 100;

/** When the palette last changed, so only the button that caused it turns its icon. */
let switchedAt = 0;

/** Sun or moon: shows the look you would switch to. */
export function ThemeToggle({ onPress }: { onPress: (next: Scheme, event: GestureResponderEvent) => void }) {
  const { t } = useStore();
  const next: Scheme = getScheme() === 'dark' ? 'light' : 'dark';
  const turning = motionAllowed() && Date.now() - switchedAt < 600;
  const turn = useRef(new Animated.Value(turning ? 0 : 1)).current;

  // The screen is rebuilt when the palette changes, so the new icon turns in on mount.
  useEffect(() => {
    const animation = Animated.timing(turn, { toValue: 1, delay: 60, duration: 420, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => turn.setValue(1), 900);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [turn]);

  return (
    <IconButton
      onPress={(event) => onPress(next, event)}
      accessibilityLabel={`${t('theme')}: ${t(next === 'dark' ? 'themeDark' : 'themeLight')}`}
    >
      <Animated.View
        style={{
          transform: [
            { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) },
            { scale: turn.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
          ],
        }}
      >
        <MaterialCommunityIcons name={next === 'dark' ? 'weather-night' : 'white-balance-sunny'} size={20} color={colors.ink} />
      </Animated.View>
    </IconButton>
  );
}

/**
 * The new background spreads from the tapped point until it covers the screen, the
 * palette changes underneath it, and it fades to show the same screen in the new look.
 */
export function ThemeSweep({ x, y, to, onCovered, onDone }: { x: number; y: number; to: Scheme; onCovered: () => void; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const spread = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const steps = useRef({ onCovered, onDone });
  steps.current = { onCovered, onDone };
  // Far enough to reach the furthest corner from wherever the tap was.
  const reach = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * 2 + 40;

  useEffect(() => {
    Animated.timing(spread, { toValue: 1, duration: COVER_MS, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
    // Timers drive the steps, so a dropped animation can neither lose the change nor
    // leave the cover on screen.
    const cover = setTimeout(() => {
      switchedAt = Date.now();
      steps.current.onCovered();
      Animated.timing(fade, { toValue: 0, delay: 40, duration: CLEAR_MS, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    }, COVER_MS + 20);
    const done = setTimeout(() => steps.current.onDone(), COVER_MS + CLEAR_MS + 100);
    return () => {
      clearTimeout(cover);
      clearTimeout(done);
    };
  }, [spread, fade]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.layer]}>
      <Animated.View
        style={{
          position: 'absolute',
          left: x - DOT / 2,
          top: y - DOT / 2,
          width: DOT,
          height: DOT,
          borderRadius: DOT / 2,
          backgroundColor: (to === 'dark' ? darkPalette : lightPalette).canvas,
          opacity: fade,
          transform: [{ scale: spread.interpolate({ inputRange: [0, 1], outputRange: [0.01, reach / DOT] }) }],
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ layer: { zIndex: 25, elevation: 25, overflow: 'hidden' } });
