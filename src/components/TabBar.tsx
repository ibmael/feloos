import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from './Icon';
import { colors, shadow, spacing, themedStyles } from '../theme';
import { PopIn, PressScale, motionAllowed } from './motion';
import { Text, useLayout, type IconName } from './ui';
import { useStore } from '../store';
import type { TKey } from '../i18n';

export type TabId = 'home' | 'reports' | 'budgets' | 'settings';

const PILL = 56;

const TABS: { id: TabId; icon: IconName; key: TKey }[] = [
  { id: 'home', icon: 'home-variant-outline', key: 'tabHome' },
  { id: 'reports', icon: 'chart-box-outline', key: 'tabReports' },
  { id: 'budgets', icon: 'wallet-outline', key: 'tabBudgets' },
  { id: 'settings', icon: 'cog-outline', key: 'tabSettings' },
];

export function TabBar({
  active,
  onSelect,
  onAdd,
}: {
  active: TabId;
  onSelect: (tab: TabId) => void;
  onAdd: () => void;
}) {
  const { t } = useStore();
  const layout = useLayout();
  // The pill behind the active icon. Each tab reports its centre, so the pill lands
  // right in both reading directions and around the add button.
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
          <PopIn key={isActive ? 'on' : 'off'} from={isActive ? 0.7 : 1}>
          <Icon
            name={tab.icon}
            weight={isActive ? 'fill' : 'regular'}
            size={24}
            color={isActive ? colors.onBrand : colors.onBar}
          />
          </PopIn>
        </View>
        <Text size={12} weight={isActive ? 'semibold' : 'medium'} color={isActive ? colors.brand : colors.onBar}>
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
        <View style={styles.addSlot}>
          <PressScale onPress={onAdd} scaleTo={0.92} accessibilityLabel={t('addExpense')} style={styles.add}>
            <Icon name="plus" size={34} color={colors.white} />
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
    backgroundColor: colors.bar,
    borderRadius: 32,
    paddingVertical: 10,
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
  icon: { height: 34, justifyContent: 'center' },
  pill: {
    position: 'absolute',
    left: 0,
    top: 12,
    width: PILL,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.brand,
  },
  addSlot: {
    width: 74,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.coin,
    // Cut out of the bar by a ring of the canvas.
    borderWidth: 5,
    borderColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -30,
  },
}));
