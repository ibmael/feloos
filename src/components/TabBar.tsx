import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, shadow, spacing, themedStyles } from '../theme';
import { PressScale, motionAllowed } from './motion';
import { Text, useLayout, type IconName } from './ui';
import { useStore } from '../store';
import type { TKey } from '../i18n';

export type TabId = 'home' | 'reports' | 'budgets' | 'settings';

const PILL = 52;

const TABS: { id: TabId; icon: IconName; activeIcon: IconName; key: TKey }[] = [
  { id: 'home', icon: 'home-variant-outline', activeIcon: 'home-variant', key: 'tabHome' },
  { id: 'reports', icon: 'chart-box-outline', activeIcon: 'chart-box', key: 'tabReports' },
  { id: 'budgets', icon: 'wallet-outline', activeIcon: 'wallet', key: 'tabBudgets' },
  { id: 'settings', icon: 'cog-outline', activeIcon: 'cog', key: 'tabSettings' },
];

export function TabBar({
  active,
  onSelect,
  onMic,
}: {
  active: TabId;
  onSelect: (tab: TabId) => void;
  onMic: () => void;
}) {
  const { t } = useStore();
  const layout = useLayout();
  // The pill behind the active icon. Each tab reports its centre, so the pill lands
  // right in both reading directions and around the microphone.
  const [centres, setCentres] = useState<Partial<Record<TabId, number>>>({});
  const x = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);
  const centre = centres[active];
  useEffect(() => {
    if (centre === undefined) return;
    const target = centre - PILL / 2;
    if (!placed.current || !motionAllowed()) {
      placed.current = true;
      x.setValue(target);
      return;
    }
    Animated.spring(x, { toValue: target, damping: 22, stiffness: 260, mass: 0.8, useNativeDriver: true }).start();
  }, [centre, x]);
  const left = TABS.slice(0, 2);
  const right = TABS.slice(2);

  const renderTab = (tab: (typeof TABS)[number]) => {
    const isActive = tab.id === active;
    return (
      <Pressable
        key={tab.id}
        onPress={() => onSelect(tab.id)}
        onLayout={(event) => {
          const { x: left, width } = event.nativeEvent.layout;
          setCentres((prev) => (prev[tab.id] === left + width / 2 ? prev : { ...prev, [tab.id]: left + width / 2 }));
        }}
        style={styles.tab}
        hitSlop={6}
        accessibilityRole="tab"
        accessibilityState={{ selected: isActive }}
      >
        <View style={styles.icon}>
          <MaterialCommunityIcons
            name={isActive ? tab.activeIcon : tab.icon}
            size={22}
            color={isActive ? colors.primary : colors.muted}
          />
        </View>
        <Text size={11} weight={isActive ? 'semibold' : 'medium'} color={isActive ? colors.primary : colors.muted}>
          {t(tab.key)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.bar, { flexDirection: layout.row }]}>
        {centre !== undefined ? <Animated.View style={[styles.pill, { transform: [{ translateX: x }] }]} /> : null}
        {left.map(renderTab)}
        <View style={styles.micSlot}>
          <PressScale onPress={onMic} scaleTo={0.92} accessibilityLabel={t('voiceEntry')} style={styles.mic}>
            <MaterialCommunityIcons name="microphone" size={24} color={colors.white} />
          </PressScale>
        </View>
        {right.map(renderTab)}
      </View>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  wrap: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    paddingTop: spacing.sm,
    backgroundColor: colors.canvas,
  },
  bar: {
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    ...shadow,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingVertical: 2,
  },
  icon: { height: 30, justifyContent: 'center' },
  pill: {
    position: 'absolute',
    left: 0,
    top: spacing.sm + 2,
    width: PILL,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
  },
  micSlot: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mic: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryButton,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    ...shadow,
  },
}));
