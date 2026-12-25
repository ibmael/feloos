import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, type GestureResponderEvent } from 'react-native';
import { Icon } from './Icon';
import { colors, getScheme, type Scheme } from '../theme';
import { StoreContext, useStore, type StoreValue } from '../store';
import { isRecolouring } from './motion';
import { IconButton } from './ui';

const FADE_MS = 340;

/** Sun or moon: shows the look you would switch to. */
export function ThemeToggle({ onPress }: { onPress: (next: Scheme, event: GestureResponderEvent) => void }) {
  const { t } = useStore();
  const next: Scheme = getScheme() === 'dark' ? 'light' : 'dark';
  const turning = isRecolouring();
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
        <Icon name={next === 'dark' ? 'weather-night' : 'white-balance-sunny'} size={20} color={colors.ink} />
      </Animated.View>
    </IconButton>
  );
}

/**
 * The whole app in one palette. When the palette changes, the new layer fades in over the
 * old one, which holds still underneath: same screen, same scroll position, only the
 * colours move. Nothing covers the content on the way.
 *
 * `held` keeps the old layer from rendering again. Colours are looked up while rendering,
 * so a layer that does not render keeps the ones it has, and it has its own store provider
 * so the change of theme does not reach it either.
 */
export const ThemeLayer = React.memo(
  function ThemeLayer({ store, entering, onEntered, children }: { store: StoreValue; entering: boolean; held: boolean; onEntered: () => void; children: React.ReactNode }) {
    const shown = useRef(new Animated.Value(entering ? 0 : 1)).current;
    const entered = useRef(onEntered);
    entered.current = onEntered;
    const arriving = useRef(entering).current;

    useEffect(() => {
      if (!arriving) return;
      const animation = Animated.timing(shown, { toValue: 1, duration: FADE_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
      animation.start();
      // A timer, not the animation callback, so a dropped animation cannot leave the old look on top.
      const done = setTimeout(() => {
        shown.setValue(1);
        entered.current();
      }, FADE_MS + 60);
      return () => {
        clearTimeout(done);
        animation.stop();
      };
    }, [arriving, shown]);

    return (
      <StoreContext.Provider value={store}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>{children}</Animated.View>
      </StoreContext.Provider>
    );
  },
  (_, next) => next.held,
);
