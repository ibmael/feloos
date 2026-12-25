import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AnimatedBar, FadeIn, PressScale, motionAllowed } from './motion';
import { colors, radius, shadow, spacing, type, type Weight, themedStyles } from '../theme';
import { useStore } from '../store';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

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

export function Screen({
  children,
  scroll = true,
  padded = true,
  contentStyle,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: ViewStyle;
  footer?: React.ReactNode;
}) {
  const keyboard = useKeyboardHeight();
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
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
          <ScrollView
            ref={scroller}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: keyboard }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={16}
            onScroll={(event) => { offset.current = event.nativeEvent.contentOffset.y; }}
          >
            {body}
          </ScrollView>
        ) : (
          body
        )}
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
  onBack,
  right,
  large = false,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  large?: boolean;
}) {
  const layout = useLayout();
  return (
    <View style={[styles.header, { flexDirection: layout.row }]}>
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <Text size={13} color={colors.muted} style={{ marginBottom: 2 }}>
            {subtitle}
          </Text>
        ) : null}
        <Text weight="bold" size={large ? 26 : 20} align={layout.textAlign} style={large ? { lineHeight: 38 } : undefined}>
          {title}
        </Text>
      </View>
      <View style={[styles.headerActions, { flexDirection: layout.row }]}>
        {right}
        {onBack ? (
          <Pressable onPress={onBack} style={styles.iconButton} hitSlop={8}>
            <MaterialCommunityIcons
              name={layout.isRTL ? 'arrow-right' : 'arrow-left'}
              size={20}
              color={colors.ink}
            />
          </Pressable>
        ) : null}
      </View>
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
      {children ?? (icon ? <MaterialCommunityIcons name={icon} size={size} color={color} /> : null)}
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
  variant?: 'primary' | 'soft' | 'ghost' | 'danger' | 'coin' | 'onBrand';
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const layout = useLayout();
  const palette = {
    primary: { bg: colors.primaryButton, fg: colors.white, border: colors.primaryButton },
    soft: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
    ghost: { bg: 'transparent', fg: colors.inkSoft, border: colors.borderStrong },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
    // The two that sit on a brand panel.
    coin: { bg: colors.coin, fg: colors.onCoin, border: colors.coin },
    onBrand: { bg: 'rgba(255,255,255,0.12)', fg: colors.white, border: 'transparent' },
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
      {loading ? <ActivityIndicator size="small" color={disabled ? colors.faint : palette.fg} /> : null}
      {icon && !loading ? <MaterialCommunityIcons name={icon} size={18} color={disabled ? colors.faint : palette.fg} /> : null}
      <Text weight="semibold" size={15} color={disabled ? colors.faint : palette.fg}>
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
      {icon ? <MaterialCommunityIcons name={icon} size={13} color={fg} /> : null}
      <Text size={12} weight="medium" color={fg}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Progress({ value, color = colors.primary, height = 8 }: { value: number; color?: string; height?: number }) {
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
      <MaterialCommunityIcons name="account-outline" size={Math.round(size * 0.55)} color={colors.primary} />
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
      <Text size={Math.max(9, Math.round(size * 0.5))} weight="semibold" color={colors.primary}>
        {code}
      </Text>
    </View>
  );
}

export function CategoryBadge({ icon, color, tint, size = 38 }: { icon: IconName; color: string; tint: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: tint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <MaterialCommunityIcons name={icon} size={size * 0.5} color={color} />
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
  // Cairo needs more room than the nominal font size. Let the native input use
  // its own line metrics, and grow the box with the device text setting.
  const lineRoom = Math.ceil(Math.max(size, enteredSize) * Math.max(fontScale, 1) * (lang === 'ar' ? 1.75 : 1.55));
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
        {...rest}
        onFocus={onFocus}
        placeholderTextColor={colors.faint}
        style={[
          styles.input, appearance,
          { fontFamily, fontSize: size, includeFontPadding: true, minHeight: minimum,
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
            <Text size={13} weight={active ? 'semibold' : 'medium'} color={active ? colors.ink : colors.muted}>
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
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const layout = useLayout();
  const keyboard = useKeyboardHeight();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <View style={[styles.sheet, keyboard > 0 && { marginBottom: keyboard, maxHeight: '100%' }]}>
          <View style={styles.sheetHandle} />
          {title ? (
            <View style={[styles.sheetHeader, { flexDirection: layout.row }]}>
              <Text weight="semibold" size={17}>
                {title}
              </Text>
              <Pressable onPress={onClose} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={20} color={colors.muted} />
              </Pressable>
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
        </View>
      </View>
    </Modal>
  );
}

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const layout = useLayout();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.sm }}>
      <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: colors.primaryFaint, alignItems: 'center', justifyContent: 'center' }}>
        <MaterialCommunityIcons name={icon} size={24} color={colors.primary} />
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

export function ToastHost() {
  const { toast, actions } = useStore();
  const layout = useLayout();
  if (!toast) return null;
  const tone = {
    info: { bg: colors.ink, fg: colors.white, icon: 'information-outline' as IconName },
    warn: { bg: colors.warnSoft, fg: colors.warn, icon: 'alert-outline' as IconName },
    danger: { bg: colors.dangerSoft, fg: colors.danger, icon: 'alert-circle-outline' as IconName },
  }[toast.tone];
  return (
    <View pointerEvents="box-none" style={styles.toastWrap}>
      <FadeIn key={toast.title} offset={28}>
      <Pressable onPress={actions.dismissToast} style={[styles.toast, { backgroundColor: tone.bg, flexDirection: layout.row }]}>
        <MaterialCommunityIcons name={tone.icon} size={20} color={tone.fg} />
        <View style={{ flex: 1 }}>
          <Text weight="semibold" size={14} color={tone.fg} align={layout.textAlign}>
            {toast.title}
          </Text>
          {toast.body ? (
            <Text size={12} color={tone.fg} align={layout.textAlign} style={{ opacity: 0.9 }}>
              {toast.body}
            </Text>
          ) : null}
        </View>
      </Pressable>
      </FadeIn>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headerActions: { alignItems: 'center', gap: spacing.sm },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  button: {
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
  },
  chip: {
    paddingHorizontal: 10,
    height: 28,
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
    backgroundColor: colors.cardMuted,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    color: colors.ink,
  },
  segmented: {
    backgroundColor: colors.primaryFaint,
    borderRadius: radius.md,
    padding: SEGMENT_GAP,
    gap: SEGMENT_GAP,
  },
  segmentThumb: {
    position: 'absolute',
    left: SEGMENT_GAP,
    top: SEGMENT_GAP,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    ...shadow,
  },
  segment: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.card,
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
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  toastWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 96,
  },
  toast: {
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
    alignItems: 'center',
    ...shadow,
  },
}));
