import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useLayoutEffect } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  type GestureResponderEvent,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  TextInputProps,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
  useWindowDimensions,
  Keyboard,
  Platform,
  Switch,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from './Icon';
import { AnimatedBar, FadeIn, PopIn, PressScale, isRecolouring, motionAllowed } from './motion';
import { colors, radius, shadow, spacing, type, type Weight, themedStyles } from '../theme';
import { keptValue, rememberKept } from '../lib/kept';
import { UNDO_MS, useStore } from '../store';

export type { IconName };

export function useLayout() {
  const { isRTL } = useStore();
  return {
    isRTL,
    row: (isRTL ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    textAlign: (isRTL ? 'right' : 'left') as 'left' | 'right',
    start: (isRTL ? 'flex-end' : 'flex-start') as 'flex-start' | 'flex-end',
    end: (isRTL ? 'flex-start' : 'flex-end') as 'flex-start' | 'flex-end',
  };
}

interface TextWrapperProps extends TextProps {
  weight?: Weight;
  size?: number;
  color?: string;
  align?: 'left' | 'right' | 'center';
  style?: TextStyle | TextStyle[];
}

export function Text({ weight = 'regular', size = 15, color = colors.ink, align, style, ...rest }: TextWrapperProps) {
  const { lang } = useStore();
  return (
    <RNText
      {...rest}
      style={[
        type(lang, weight, size),
        { color },
        align ? { textAlign: align } : null,
        style,
      ]}
    />
  );
}

/**
 * The keyboard's height while it is open. Screens pad their scroll content by it so a
 * focused field can always be scrolled above the keyboard, and sheets lift by it so a
 * field inside a sheet is never clipped by it.
 */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', (event) => setHeight(event.endCoordinates.height));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setHeight(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}

/** Lets a field ask the screen it sits in to scroll it above the keyboard. */
const FieldFocusContext = createContext<((delta: number) => void) | null>(null);

/** Where the screen in front is scrolled to. */
let lastOffset = 0;

export function Screen({
  children,
  scroll = true,
  padded = true,
  contentStyle,
  footer,
  bleed = false,
  hero,
  overlay,
  onOffset,
  scrollY,
  keep,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: ViewStyle;
  footer?: React.ReactNode;
  /** Content starts right at the top edge, for a screen that opens with a panel. */
  bleed?: boolean;
  /** Full-width block above the padded content. */
  hero?: React.ReactNode;
  /** Stays in place over the content. */
  overlay?: React.ReactNode;
  onOffset?: (y: number) => void;
  /** Follows the scroll position, for something that moves along with it. */
  scrollY?: Animated.Value;
  /** Comes back to where it was scrolled to, under this name. */
  keep?: string;
}) {
  const keyboard = useKeyboardHeight();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  // Changing the palette rebuilds the screen; it comes back where it was scrolled to.
  const startAt = useRef(isRecolouring() ? lastOffset : keep ? keptValue(keep, 0) : 0).current;
  const offset = useRef(startAt);
  useLayoutEffect(() => {
    lastOffset = startAt;
    if (startAt) scroller.current?.scrollTo({ y: startAt, animated: false });
  }, [startAt]);
  const ownY = useRef(new Animated.Value(0)).current;
  // Bring a focused field above the keyboard: the field measures how far it overflows
  // the visible area and the screen scrolls exactly that much, so the field, its label
  // and the save button under it all end up on screen.
  const ensureVisible = useCallback((delta: number) => {
    if (!scroll) return;
    offset.current = Math.max(0, offset.current + delta);
    scroller.current?.scrollTo({ y: offset.current, animated: true });
  }, [scroll]);
  const body = (
    <View style={[{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: padded ? spacing.lg : 0, paddingBottom: scroll ? spacing.xxxl + spacing.xxl : 0 }, contentStyle]}>
      {children}
    </View>
  );
  return (
    <FieldFocusContext.Provider value={scroll ? ensureVisible : null}>
      <View style={styles.screen}>
        {scroll ? (
          <Animated.ScrollView
            contentOffset={{ x: 0, y: startAt }}
            ref={scroller}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: bleed ? 0 : spacing.sm, paddingBottom: keyboard }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY ?? ownY } } }], {
              useNativeDriver: true,
              listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
                offset.current = event.nativeEvent.contentOffset.y;
                lastOffset = offset.current;
                if (keep) rememberKept(keep, offset.current);
                onOffset?.(offset.current);
              },
            })}
          >
            {hero}
            {body}
          </Animated.ScrollView>
        ) : (
          <>
            {hero}
            {body}
          </>
        )}
        {overlay}
        {footer}
      </View>
    </FieldFocusContext.Provider>
  );
}

export function Card({
  children,
  style,
  tone = 'card',
  padded = true,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  tone?: 'card' | 'muted' | 'primary';
  padded?: boolean;
}) {
  return (
    <View
      style={[
        styles.card,
        padded && { padding: spacing.lg },
        tone === 'muted' && { backgroundColor: colors.cardMuted },
        tone === 'primary' && { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Header({
  title,
  subtitle,
  right,
  large = false,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  large?: boolean;
}) {
  const layout = useLayout();
  return (
    <View style={styles.header}>
      {layout.isRTL && right ? <View style={styles.headerActions}>{right}</View> : null}
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <Text size={13} color={colors.muted} align={layout.textAlign} style={{ marginBottom: 2 }}>
            {subtitle}
          </Text>
        ) : null}
        <Text weight="bold" size={large ? 32 : 21} align={layout.textAlign} style={large ? { lineHeight: 46 } : undefined}>
          {title}
        </Text>
      </View>
      {!layout.isRTL && right ? <View style={styles.headerActions}>{right}</View> : null}
    </View>
  );
}

export function IconButton({
  icon,
  onPress,
  color = colors.ink,
  background = colors.card,
  size = 20,
  style,
  accessibilityLabel,
  children,
}: {
  icon?: IconName;
  /** Drawn instead of `icon`, for a button whose glyph moves. */
  children?: React.ReactNode;
  accessibilityLabel?: string;
  onPress?: (event: GestureResponderEvent) => void;
  color?: string;
  background?: string;
  size?: number;
  style?: ViewStyle;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: background, opacity: pressed ? 0.7 : 1 },
        style,
      ]}
    >
      {children ?? (icon ? <Icon name={icon} size={size} color={color} /> : null)}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'onBrand';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const layout = useLayout();
  const palette = {
    primary: { bg: colors.primaryButton, fg: colors.onPrimary, border: colors.primaryButton },
    soft: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
    ghost: { bg: 'transparent', fg: colors.inkSoft, border: colors.borderStrong },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
    // The one that sits on a mango panel, the same in both themes.
    onBrand: { bg: colors.onBrand, fg: colors.white, border: colors.onBrand },
  }[variant];
  return (
    <PressScale
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      style={[
        styles.button,
        {
          backgroundColor: disabled ? colors.cardMuted : palette.bg,
          borderColor: disabled ? colors.borderStrong : palette.border,
          flexDirection: layout.row,
        },
        style as ViewStyle,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={disabled ? colors.muted : palette.fg} /> : null}
      {icon && !loading ? <Icon name={icon} size={18} color={disabled ? colors.muted : palette.fg} /> : null}
      <Text weight="semibold" size={15} color={disabled ? colors.muted : palette.fg}>
        {label}
      </Text>
    </PressScale>
  );
}

export function Chip({
  label,
  icon,
  tone = 'neutral',
  onPress,
  active,
}: {
  label: string;
  icon?: IconName;
  tone?: 'neutral' | 'primary';
  onPress?: () => void;
  active?: boolean;
}) {
  const layout = useLayout();
  const bg = active || tone === 'primary' ? colors.primarySoft : colors.card;
  const fg = active || tone === 'primary' ? colors.primary : colors.inkSoft;
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={onPress ? label : undefined}
      accessibilityState={onPress && active !== undefined ? { selected: active } : undefined}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: bg, borderColor: active ? colors.primarySoft : colors.border, flexDirection: layout.row }]}
    >
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text size={12} weight="medium" color={fg}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Progress({ value, color = colors.primary, height = 10 }: { value: number; color?: string; height?: number }) {
  const { isRTL } = useLayout();
  return <AnimatedBar value={value} color={color} height={height} track={colors.border} rtl={isRTL} />;
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
  style,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}) {
  const layout = useLayout();
  return (
    <View style={[styles.sectionHeader, { flexDirection: layout.row }, style]}>
      <Text weight="semibold" size={15} align={layout.textAlign}>
        {title}
      </Text>
      {actionLabel ? (
        <Pressable onPress={onAction} hitSlop={6}>
          <Text size={13} weight="medium" color={colors.primary}>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Avatar({
  uri,
  name,
  size = 44,
}: {
  uri?: string;
  name?: string;
  size?: number;
}) {
  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.primaryFaint }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.primaryFaint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="account-outline" size={Math.round(size * 0.55)} color={colors.primary} />
    </View>
  );
}

export function CountryBadge({ code, size = 20 }: { code: string; size?: number }) {
  return (
    <View
      style={{
        width: size * 1.6,
        height: size,
        borderRadius: 5,
        backgroundColor: colors.primaryFaint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text size={Math.max(12, Math.round(size * 0.5))} weight="semibold" color={colors.primary}>
        {code}
      </Text>
    </View>
  );
}

export function CategoryBadge({ icon, color, size = 42 }: { icon: IconName; color: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} weight="duotone" size={size * 0.56} color={colors.white} />
    </View>
  );
}

export function Row({
  left,
  right,
  style,
}: {
  left: React.ReactNode;
  right?: React.ReactNode;
  style?: ViewStyle;
}) {
  const layout = useLayout();
  return (
    <View style={[{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }, style]}>
      <View style={{ flex: 1 }}>{left}</View>
      {right}
    </View>
  );
}

export function Divider({ style }: { style?: ViewStyle }) {
  return <View style={[{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }, style]} />;
}

export function Field({
  label,
  hint,
  style,
  placeholderSize = 15,
  ...rest
}: Omit<TextInputProps, 'style'> & { label?: string; hint?: string; style?: TextStyle; placeholderSize?: number }) {
  const layout = useLayout();
  const { lang } = useStore();
  const { fontScale } = useWindowDimensions();
  const supplied = StyleSheet.flatten(style) ?? {};
  const { lineHeight: _lineHeight, height: requestedHeight, minHeight: requestedMin, ...appearance } = supplied;
  const enteredSize = appearance.fontSize ?? 15;
  const size = rest.value || rest.defaultValue ? enteredSize : Math.min(enteredSize, placeholderSize);
  // Arabic letters need more room than the nominal font size. Let the native input use
  // its own line metrics, and grow the box with the device text setting.
  const lineRoom = Math.ceil(Math.max(size, enteredSize) * Math.max(fontScale, 1) * 1.5);
  const minimum = Math.max(48, typeof requestedHeight === 'number' ? requestedHeight : 0,
    typeof requestedMin === 'number' ? requestedMin : 0, lineRoom + (rest.multiline ? 34 : 16));
  const { fontFamily } = type(lang, 'regular', size);
  const nudge = useContext(FieldFocusContext);
  const keyboard = useKeyboardHeight();
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const onFocus = (event: Parameters<NonNullable<TextInputProps['onFocus']>>[0]) => {
    rest.onFocus?.(event);
    // A field under the keyboard gets the screen to scroll just enough that the field,
    // its label above it and the save button below it are all visible.
    requestAnimationFrame(() => {
      box.current?.measureInWindow((_x: number, y: number, _width: number, height: number) => {
        const visibleBottom = windowHeight - keyboard - spacing.md;
        const overflow = y + height - visibleBottom;
        if (overflow > 0) nudge?.(overflow + spacing.xxl);
      });
    });
  };
  return (
    <View style={{ gap: 6 }} ref={box}>
      {label ? <Text size={13} weight="medium" color={colors.muted} align={layout.textAlign}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.faint}
        {...rest}
        onFocus={onFocus}
        style={[
          styles.input, appearance,
          { fontFamily: appearance.fontFamily ?? fontFamily, fontSize: size, includeFontPadding: true, minHeight: minimum,
            ...(rest.multiline ? {} : { height: minimum }),
            paddingVertical: rest.multiline ? 10 : 0,
            textAlignVertical: rest.multiline ? 'top' : 'center', textAlign: layout.textAlign },
        ]}
      />
      {hint ? <Text size={12} color={colors.faint} align={layout.textAlign}>{hint}</Text> : null}
    </View>
  );
}

const SEGMENT_GAP = 4;

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const layout = useLayout();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const place = layout.isRTL ? options.length - 1 - index : index;
  const slot = width > 0 ? (width - SEGMENT_GAP * (options.length + 1)) / options.length : 0;
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  // The thumb slides to the choice; the first placement is immediate.
  useEffect(() => {
    if (!slot) return;
    const target = place * (slot + SEGMENT_GAP);
    if (!placed.current || !motionAllowed()) {
      placed.current = true;
      x.setValue(target);
      return;
    }
    Animated.timing(x, { toValue: target, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [place, slot, x]);
  return (
    <View style={[styles.segmented, { flexDirection: layout.row }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {slot ? <Animated.View style={[styles.segmentThumb, { width: slot, transform: [{ translateX: x }] }]} /> : null}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={styles.segment}
          >
            <Text size={13} weight={active ? 'semibold' : 'medium'} color={active ? colors.onPrimary : colors.inkSoft}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Sheet({
  visible,
  onClose,
  title,
  icon,
  tone = 'brand',
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  icon?: IconName;
  /** `danger` for a sheet that asks before something is lost. */
  tone?: 'brand' | 'danger';
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const layout = useLayout();
  const { t } = useStore();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable style={{ flex: 1, outlineWidth: 0, outlineStyle: 'solid' }} accessible={false} onPress={onClose} />
        <FadeIn offset={60} style={[styles.sheet, keyboard > 0 && { marginBottom: keyboard, maxHeight: '100%' }]}>
          <View style={styles.sheetHandle} />
          {title ? (
            <View style={[styles.sheetHeader, { flexDirection: layout.row }]}>
              {icon ? (
                <View style={[styles.sheetIcon, tone === 'danger' && { backgroundColor: colors.dangerSoft }]}>
                  <Icon name={icon} weight="duotone" size={25} color={tone === 'danger' ? colors.danger : colors.onBrand} />
                </View>
              ) : null}
              <Text weight="bold" size={20} align={layout.textAlign} style={{ flex: 1 }} accessibilityRole="header">
                {title}
              </Text>
              <IconButton icon="close" accessibilityLabel={t('close')} onPress={onClose} />
            </View>
          ) : null}
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: spacing.lg }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: spacing.md }}>{footer}</View> : null}
        </FadeIn>
      </View>
    </Modal>
  );
}

/** One choice of a few, in a sheet. */
export function Option({ label, detail, left, selected, onPress }: { label: string; detail?: string; left?: React.ReactNode; selected: boolean; onPress: () => void }) {
  const layout = useLayout();
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.option, { flexDirection: layout.row }, selected && { borderColor: colors.primary }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Text size={16} weight={selected ? 'semibold' : 'medium'} align={layout.textAlign}>
          {label}
        </Text>
        {detail ? <Text size={13} color={colors.muted} align={layout.textAlign}>{detail}</Text> : null}
      </View>
      {selected ? <PopIn><Icon name="check-circle" weight="fill" size={24} color={colors.primary} /></PopIn> : null}
    </Pressable>
  );
}

/** A dashed tile in the place the next one will take. */
export function AddTile({ label, onPress, height = 88 }: { label: string; onPress: () => void; height?: number }) {
  return (
    <PressScale onPress={onPress} accessibilityLabel={label}>
      <View style={[styles.addTile, { height }]}>
        <Icon name="plus" size={26} color={colors.primary} />
        <Text weight="semibold" size={14} align="center" color={colors.primary}>
          {label}
        </Text>
      </View>
    </PressScale>
  );
}

export function Toggle({ label, value, onChange, disabled }: { label: string; value: boolean; onChange: (value: boolean) => void; disabled?: boolean }) {
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      disabled={disabled}
      onValueChange={onChange}
      trackColor={{ false: colors.borderStrong, true: colors.primary }}
      thumbColor={colors.white}
      // The browser preview paints its own colour on the knob unless told not to.
      {...(Platform.OS === 'web' ? { activeThumbColor: colors.white } : null)}
    />
  );
}

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const layout = useLayout();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.sm }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primaryFaint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} weight="duotone" size={28} color={colors.primary} />
      </View>
      <Text weight="semibold" size={15} align="center">
        {title}
      </Text>
      {body ? (
        <Text size={13} color={colors.muted} align="center" style={{ maxWidth: 280 }}>
          {body}
        </Text>
      ) : null}
      <View style={{ height: 0 }} />
      {layout.isRTL ? null : null}
    </View>
  );
}

/** The time left to undo, running out along the bottom edge. */
function TimeLeft({ color }: { color: string }) {
  const layout = useLayout();
  const left = useRef(new Animated.Value(1)).current;
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const animation = Animated.timing(left, { toValue: 0, duration: UNDO_MS, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [left]);
  return (
    <View pointerEvents="none" style={styles.timeLeft} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Animated.View style={{ height: 3, backgroundColor: color, transform: [{ translateX: left.interpolate({ inputRange: [0, 1], outputRange: [layout.isRTL ? width : -width, 0] }) }] }} />
    </View>
  );
}

/**
 * One line about what just happened. Petrol, so it stands out on the mango panels it lands on,
 * and red only for a limit that was passed.
 */
export function ToastHost() {
  const { toast, actions, t } = useStore();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  // Kept while it leaves, so it slides back up with its words still on it.
  const [shown, setShown] = useState(toast);
  const place = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (toast) {
      setShown(toast);
      place.setValue(motionAllowed() ? 0 : 1);
      const animation = Animated.spring(place, { toValue: 1, damping: 17, stiffness: 240, mass: 0.8, useNativeDriver: true });
      animation.start();
      return () => animation.stop();
    }
    const animation = Animated.timing(place, { toValue: 0, duration: motionAllowed() ? 180 : 0, easing: Easing.in(Easing.quad), useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) setShown(null); });
    return () => animation.stop();
  }, [toast, place]);
  if (!shown) return null;

  const tone = {
    done: { bg: colors.bar, fg: colors.white, soft: colors.onBar, disc: colors.brand, mark: colors.onBrand, icon: 'check' as IconName },
    info: { bg: colors.bar, fg: colors.white, soft: colors.onBar, disc: colors.onBrandSoft, mark: colors.onBrand, icon: 'information-outline' as IconName },
    warn: { bg: colors.bar, fg: colors.white, soft: colors.onBar, disc: colors.brandLine, mark: colors.onBrand, icon: 'alert-outline' as IconName },
    danger: { bg: colors.coinEdge, fg: colors.white, soft: colors.white, disc: colors.white, mark: colors.coinEdge, icon: 'alert-circle-outline' as IconName },
  }[shown.tone];
  return (
    <View pointerEvents="box-none" style={[styles.toastWrap, { top: insets.top + spacing.sm }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        pointerEvents={toast ? 'auto' : 'none'}
        style={[styles.toastShade, { opacity: place.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: place.interpolate({ inputRange: [0, 1], outputRange: [-46, 0] }) }, { scale: place.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }] }]}
      >
        <Pressable onPress={actions.dismissToast} style={[styles.toast, { backgroundColor: tone.bg, flexDirection: layout.row }]}>
          <PopIn key={`disc${shown.id}`} delay={90} from={0.3} style={[styles.toastDisc, { backgroundColor: tone.disc }]}>
            <Icon name={shown.icon ?? tone.icon} size={22} color={tone.mark} />
          </PopIn>
          <View style={{ flex: 1, gap: 1 }}>
            <Text weight="semibold" size={15} color={tone.fg} align={layout.textAlign}>{shown.title}</Text>
            {shown.body ? <Text size={13} color={tone.soft} align={layout.textAlign}>{shown.body}</Text> : null}
          </View>
          {shown.undo ? (
            <Pressable
              onPress={() => { shown.undo?.(); actions.dismissToast(); }}
              accessibilityRole="button"
              hitSlop={8}
              style={({ pressed }) => [styles.undo, { backgroundColor: tone.disc, opacity: pressed ? 0.75 : 1 }]}
            >
              <Text weight="semibold" size={14} color={tone.mark}>{t('undo')}</Text>
            </Pressable>
          ) : null}
          {shown.undo && toast ? <TimeLeft key={`left${shown.id}`} color={tone.disc} /> : null}
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    // Drawn only when a caller colours it, for a chosen card.
    borderWidth: 1.5,
    borderColor: colors.card,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  button: {
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
  },
  addTile: {
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: 14,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressTrack: {
    backgroundColor: colors.border,
    borderRadius: radius.pill,
    overflow: 'hidden',
    width: '100%',
  },
  sectionHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    color: colors.ink,
  },
  segmented: {
    backgroundColor: colors.primarySoft,
    borderRadius: radius.md,
    padding: SEGMENT_GAP,
    gap: SEGMENT_GAP,
  },
  segmentThumb: {
    position: 'absolute',
    left: SEGMENT_GAP,
    top: SEGMENT_GAP,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.primaryButton,
  },
  segment: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  option: { alignItems: 'center', gap: spacing.md, minHeight: 64, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.lg, borderWidth: 2, borderColor: colors.card, backgroundColor: colors.card },
  sheetIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brand },
  sheet: {
    backgroundColor: colors.canvas,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    maxHeight: '88%',
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.md,
  },
  sheetHeader: {
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  toastWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
  },
  undo: { minHeight: 42, justifyContent: 'center', paddingHorizontal: spacing.lg, borderRadius: 21 },
  toastShade: { borderRadius: radius.lg, ...shadow },
  toastDisc: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  timeLeft: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, overflow: 'hidden' },
  toast: {
    borderRadius: radius.lg,
    overflow: 'hidden',
    minHeight: 66,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
  },
}));
