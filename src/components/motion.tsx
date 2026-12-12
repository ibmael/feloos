import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Light motion for Feloos, built on React Native's own Animated API.
 *
 * Deliberately no third-party animation runtime: a screen must never depend on
 * an animation to become visible. Opacity only ever moves between 0.9 and 1, and
 * the movement is a transform, so if an animation is skipped for any reason the
 * content is still on screen and readable.
 *
 * Everything is short (under 250 ms), never bounces on data, and switches itself
 * off when the system asks for reduced motion.
 */

let reduceMotion = false;
AccessibilityInfo.isReduceMotionEnabled()
  .then((value) => {
    reduceMotion = value;
  })
  .catch(() => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
  reduceMotion = value;
});

export function motionAllowed(): boolean {
  return !reduceMotion;
}

/** Small rise and a hint of fade as an element mounts. Safe if it never runs. */
export function FadeIn({
  children,
  delay = 0,
  offset = 8,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offset?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!motionAllowed()) {
      progress.setValue(1);
      return;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 200,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    // Belt and braces: whatever happens to the animation, the content ends up
    // fully visible.
    const safety = setTimeout(() => progress.setValue(1), 600);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [progress, delay]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [offset, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** A pressable that answers with a small scale, so taps feel registered. */
export function PressScale({
  children,
  onPress,
  style,
  disabled,
  scaleTo = 0.97,
  accessibilityLabel,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  scaleTo?: number;
  accessibilityLabel?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const spring = (toValue: number) =>
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      damping: 26,
      stiffness: 420,
      mass: 0.5,
    }).start();
  // Layout props that size the pressable itself must sit on the Pressable, not on
  // the inner view, or flex: 1 / flex: 2 buttons never stretch inside a row.
  const flat = (StyleSheet.flatten(style) || {}) as ViewStyle;
  const outer: ViewStyle = {};
  const LAYOUT_KEYS = [
    'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth',
    'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  ] as const;
  for (const key of LAYOUT_KEYS) {
    const value = flat[key];
    if (value !== undefined) (outer as Record<string, unknown>)[key] = value;
  }
  return (
    <Pressable
      style={outer}
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        if (motionAllowed()) spring(scaleTo);
      }}
      onPressOut={() => {
        if (motionAllowed()) spring(1);
      }}
    >
      <Animated.View style={[{ flexGrow: 1, alignSelf: 'stretch' }, style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Counts a number up to its new value over ~220 ms. */
export function CountUp({
  value,
  format,
  textStyle,
}: {
  value: number;
  format: (value: number) => string;
  textStyle?: object;
}) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!motionAllowed()) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = Date.now();
    const initial = from.current;
    const duration = 220;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(initial + (value - initial) * eased);
      if (t < 1) frame.current = requestAnimationFrame(step);
      else from.current = value;
    };
    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      from.current = value;
    };
  }, [value]);

  return <Animated.Text style={textStyle}>{format(shown)}</Animated.Text>;
}

/** Fills a bar to its share instead of snapping. Driven on the JS thread. */
export function AnimatedBar({
  value,
  color,
  height = 8,
  track = '#EAEFF3',
}: {
  value: number;
  color: string;
  height?: number;
  track?: string;
}) {
  const target = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const [shown, setShown] = useState(motionAllowed() ? 0 : target);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!motionAllowed()) {
      setShown(target);
      return;
    }
    const start = Date.now();
    const initial = shown;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / 200);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(initial + (target - initial) * eased);
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <View style={{ height, width: `${Math.max(0, Math.min(1, shown)) * 100}%`, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}
