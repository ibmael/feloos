import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, type StyleProp, type AccessibilityRole, type ViewStyle } from 'react-native';

/**
 * Light motion for Feloos, built on React Native's own Animated API.
 *
 * Deliberately no third-party animation runtime: a screen must never depend on
 * an animation to become visible. Opacity only ever moves between 0.9 and 1, and
 * the movement is a transform, so if an animation is skipped for any reason the
 * content is still on screen and readable.
 *
 * Answers to a tap are short (under 260 ms). Charts and the balance take longer
 * (up to 900 ms) the first time they fill. Nothing bounces on data, and everything
 * switches itself off when the system asks for reduced motion.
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

let recolouring = false;

/** On while the same screen is being rebuilt in the other palette. */
export function setRecolouring(value: boolean): void {
  recolouring = value;
}

export function isRecolouring(): boolean {
  return recolouring;
}

/** Whether something arriving now should move. A screen that only changes colour arrives in place. */
function entrances(): boolean {
  return !reduceMotion && !recolouring;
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
  const progress = useRef(new Animated.Value(entrances() ? 0 : 1)).current;

  useEffect(() => {
    if (!entrances()) {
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

/** Springs up to size, for a badge or a tick that has just appeared. Give it a new `key` to play again. */
export function PopIn({ children, delay = 0, from = 0.6, style }: { children: React.ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(entrances() ? from : 1)).current;
  useEffect(() => {
    if (!entrances()) return;
    const animation = Animated.spring(scale, { toValue: 1, delay, damping: 11, stiffness: 210, mass: 0.7, useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => scale.setValue(1), delay + 1100);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [scale, delay]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** A wash of colour behind something new, gone in a moment. */
export function Glow({ color, children }: { color: string; children: React.ReactNode }) {
  const wash = useRef(new Animated.Value(entrances() ? 1 : 0)).current;
  useEffect(() => {
    if (!entrances()) return;
    const animation = Animated.timing(wash, { toValue: 0, delay: 500, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => wash.setValue(0), 2100);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [wash]);
  return (
    <View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, opacity: wash }]} />
      {children}
    </View>
  );
}

/** The last value each figure showed, kept while its screen is away. */
const seen = new Map<string, number>();

/**
 * How much a figure just moved: the difference lifts off it and fades. It also plays on
 * the way back to a screen, so an expense saved elsewhere is seen leaving the balance.
 */
export function ChangeFloat({ id, value, format, textStyle, style }: { id: string; value: number; format: (change: number) => string; textStyle?: object; style?: StyleProp<ViewStyle> }) {
  const [change, setChange] = useState<number | null>(null);
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const before = seen.get(id);
    seen.set(id, value);
    if (before === undefined || Math.abs(before - value) < 0.5 || !motionAllowed()) return;
    setChange(value - before);
    lift.setValue(0);
    const animation = Animated.timing(lift, { toValue: 1, delay: 150, duration: 1500, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    const done = setTimeout(() => setChange(null), 1750);
    return () => {
      clearTimeout(done);
      animation.stop();
    };
  }, [id, value, lift]);
  if (change === null) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          opacity: lift.interpolate({ inputRange: [0, 0.1, 0.65, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [16, -20] }) }],
        },
      ]}
    >
      <Animated.Text style={textStyle}>{format(change)}</Animated.Text>
    </Animated.View>
  );
}

export type Travel = 'forward' | 'back' | 'tab';

/**
 * A screen arriving. Going deeper slides in from the reading edge, going back
 * slides in from the other one, and changing tab only settles in place.
 */
export function ScreenIn({
  children,
  travel,
  rtl,
  style,
}: {
  children: React.ReactNode;
  travel: Travel;
  rtl: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const progress = useRef(new Animated.Value(entrances() ? 0 : 1)).current;
  // Fixed at mount: the direction belongs to this arrival, not to later renders.
  const from = useRef(travel === 'tab' ? 0 : 36 * (travel === 'forward' ? 1 : -1) * (rtl ? -1 : 1)).current;

  useEffect(() => {
    if (!entrances()) return;
    const animation = Animated.timing(progress, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => progress.setValue(1), 600);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [progress]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }),
          transform: [
            { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) },
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [from === 0 ? 8 : 0, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** A chart column that rises from its baseline. It keeps its real height in layout. */
export function GrowBar({ delay = 0, style }: { delay?: number; style?: StyleProp<ViewStyle> }) {
  const grow = useRef(new Animated.Value(entrances() ? 0 : 1)).current;
  useEffect(() => {
    if (!entrances()) return;
    const animation = Animated.timing(grow, { toValue: 1, delay, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.start();
    const safety = setTimeout(() => grow.setValue(1), delay + 900);
    return () => {
      clearTimeout(safety);
      animation.stop();
    };
  }, [grow, delay]);
  return (
    <Animated.View
      style={[style, { transformOrigin: 'bottom', transform: [{ scaleY: grow.interpolate({ inputRange: [0, 1], outputRange: [0.06, 1] }) }] }]}
    />
  );
}

/** Runs 0 to 1 once on mount, for drawings that need the number itself. */
export function useReveal(duration = 700): number {
  const [progress, setProgress] = useState(entrances() ? 0 : 1);
  useEffect(() => {
    if (!entrances()) {
      setProgress(1);
      return;
    }
    const start = Date.now();
    let frame = requestAnimationFrame(function step() {
      const t = Math.min(1, (Date.now() - start) / duration);
      setProgress(1 - Math.pow(1 - t, 3));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [duration]);
  return progress;
}

/** A pressable that answers with a small scale, so taps feel registered. */
export function PressScale({
  children,
  onPress,
  style,
  disabled,
  scaleTo = 0.97,
  accessibilityLabel,
  accessibilityRole = 'button',
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  scaleTo?: number;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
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
  const inner: ViewStyle = { ...flat };
  const LAYOUT_KEYS = [
    'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf', 'width', 'minWidth', 'maxWidth',
    'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  ] as const;
  for (const key of LAYOUT_KEYS) {
    const value = flat[key];
    if (value !== undefined) (outer as Record<string, unknown>)[key] = value;
    // Left on both, `flex: 1` collapses the inner view's height and margins count twice.
    delete (inner as Record<string, unknown>)[key];
  }
  return (
    <Pressable
      style={outer}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        if (motionAllowed()) spring(scaleTo);
      }}
      onPressOut={() => {
        if (motionAllowed()) spring(1);
      }}
    >
      <Animated.View style={[{ flexGrow: 1, alignSelf: 'stretch' }, inner, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** What each introduced number last showed, so it counts from zero once and from there on. */
const introduced = new Map<string, number>();

/**
 * Counts a number to its new value over ~220 ms. With `intro`, the first time that
 * key appears after a launch it counts up from zero, and when its screen comes back it
 * carries on from the last value shown; both a little slower.
 */
export function CountUp({
  value,
  format,
  textStyle,
  intro,
}: {
  value: number;
  format: (value: number) => string;
  textStyle?: object;
  intro?: string;
}) {
  const first = intro !== undefined && motionAllowed() ? introduced.get(intro) ?? 0 : value;
  const from = useRef(first);
  const introducing = useRef(from.current !== value);
  const [shown, setShown] = useState(first);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!motionAllowed()) {
      setShown(value);
      from.current = value;
      return;
    }
    const start = Date.now();
    const initial = from.current;
    const duration = introducing.current ? 900 : 220;
    introducing.current = false;
    if (intro !== undefined) introduced.set(intro, value);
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
  }, [value, intro]);

  return <Animated.Text style={[{ fontVariant: ['tabular-nums'] }, textStyle]}>{format(shown)}</Animated.Text>;
}

/** Fills a bar to its share instead of snapping. Driven on the JS thread. */
export function AnimatedBar({
  value,
  color,
  height = 8,
  track = '#EAEFF3',
  rtl = false,
}: {
  value: number;
  color: string;
  height?: number;
  track?: string;
  /** Fill from the right, the way an Arabic reader expects. */
  rtl?: boolean;
}) {
  const target = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const [shown, setShown] = useState(entrances() ? 0 : target);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    if (!entrances()) {
      setShown(target);
      return;
    }
    const start = Date.now();
    const initial = shown;
    const step = () => {
      const t = Math.min(1, (Date.now() - start) / 600);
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
      <View style={{ height, alignSelf: rtl ? 'flex-end' : 'flex-start', width: `${Math.max(0, Math.min(1, shown)) * 100}%`, borderRadius: height / 2, backgroundColor: color }} />
    </View>
  );
}
