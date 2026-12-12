import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, shadow, spacing, themedStyles } from '../theme';
import { Text, type IconName } from './ui';
import { useStore } from '../store';
import type { TKey } from '../i18n';

export type TabId = 'home' | 'reports' | 'budgets' | 'settings';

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
  const left = TABS.slice(0, 2);
  const right = TABS.slice(2);

  const renderTab = (tab: (typeof TABS)[number]) => {
    const isActive = tab.id === active;
    return (
      <Pressable key={tab.id} onPress={() => onSelect(tab.id)} style={styles.tab} hitSlop={6}>
        <MaterialCommunityIcons
          name={isActive ? tab.activeIcon : tab.icon}
          size={23}
          color={isActive ? colors.primary : colors.faint}
        />
        <Text size={10} weight={isActive ? 'semibold' : 'medium'} color={isActive ? colors.primary : colors.faint}>
          {t(tab.key)}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {left.map(renderTab)}
        <View style={styles.micSlot}>
          <Pressable onPress={onMic} style={({ pressed }) => [styles.mic, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
            <MaterialCommunityIcons name="microphone" size={24} color={colors.white} />
          </Pressable>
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
    flexDirection: 'row',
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
    gap: 3,
    paddingVertical: 4,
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
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    ...shadow,
  },
}));
