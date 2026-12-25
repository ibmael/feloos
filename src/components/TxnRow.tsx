import React from 'react';
import { Pressable, View } from 'react-native';
import { colors, spacing } from '../theme';
import { useStore } from '../store';
import { categoryColor, categoryIcon } from '../lib/categories';
import { dayLabel } from '../lib/dates';
import { formatMoney } from '../lib/money';
import type { Txn } from '../types';
import { CategoryBadge, Text, useLayout } from './ui';

/** One recorded transaction, the same wherever a list of them appears. */
export function TxnRow({ txn, onPress, showDay = true }: { txn: Txn; onPress: () => void; showDay?: boolean }) {
  const { state, t, lang, money } = useStore();
  const layout = useLayout();
  const category = txn.kind === 'withdrawal' ? t('withdrawal') : t(`cat.${txn.category}`);
  const details = [category, showDay ? dayLabel(txn.date, lang) : '', txn.pot ? `${t('txnOtherPot')}: ${txn.pot}` : ''].filter(Boolean);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.lg }}
    >
      <CategoryBadge icon={categoryIcon(txn.category)} color={categoryColor(txn.category)} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text weight="semibold" size={15} align={layout.textAlign} numberOfLines={1}>
          {txn.merchant || txn.note || t(`cat.${txn.category}`)}
        </Text>
        <Text size={12} color={colors.muted} align={layout.textAlign}>
          {details.join(' · ')}
        </Text>
      </View>
      <View style={{ alignItems: layout.isRTL ? 'flex-start' : 'flex-end', gap: 2 }}>
        <Text weight="semibold" size={16} color={txn.kind === 'income' ? colors.positive : txn.kind === 'withdrawal' ? colors.inkSoft : colors.ink}>
          {txn.kind === 'income' ? '+' : '−'}
          {money(txn.amount, txn.currency, { bare: true })}
        </Text>
        {txn.currency !== state.settings.currency ? (
          <Text size={12} color={colors.muted}>
            {formatMoney(txn.amount, txn.currency, lang)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
