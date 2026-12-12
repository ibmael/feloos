import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type WithTimingConfig,
} from 'react-native-reanimated';

/**
 * Light motion for Feloos. Everything here is short (under 250 ms), never
 * bounces on data, and switches itself off when the system asks for reduced
 * motion.
 */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const FAST: WithTimingConfig = { duration: 200, easing: Easing.out(Easing.cubic) };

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

/** Fade and a small rise as an element mounts. Use `delay` to stagger a list. */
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
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(delay, withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) }));
  }, [progress, delay]);

  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ translateY: (1 - progress.value) * offset }],
  }));

  return (
    <Animated.View style={[animated, style]}>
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
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        if (!motionAllowed()) return;
        scale.value = withSpring(scaleTo, { damping: 26, stiffness: 420, mass: 0.5 });
      }}
      onPressOut={() => {
        if (!motionAllowed()) return;
        scale.value = withSpring(1, { damping: 26, stiffness: 420, mass: 0.5 });
      }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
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
  const raf = useRef<number | null>(null);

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
      if (t < 1) raf.current = requestAnimationFrame(step);
      else from.current = value;
    };
    raf.current = requestAnimationFrame(step);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
      from.current = value;
    };
  }, [value]);

  return <Animated.Text style={textStyle}>{format(shown)}</Animated.Text>;
}

/** Fills a bar to its share instead of snapping. */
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
  const progress = useSharedValue(0);

  useEffect(() => {
    const target = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    if (!motionAllowed()) {
      progress.value = target;
      return;
    }
    progress.value = withTiming(target, FAST);
  }, [value, progress]);

  const animated = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: 'hidden' }}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, animated]} />
    </View>
  );
}
