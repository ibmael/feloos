import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { Card, Field, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { CATEGORIES, categoryColor, categoryIcon, categoryTint, SPEND_CATEGORIES, INCOME_CATEGORIES, type CategoryId } from '../lib/categories';
import { parseExpenseSentence } from '../lib/parseExpense';
import { CURRENCIES } from '../lib/money';
import type { Nav } from '../nav';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'];

export function AddTransaction({ nav }: { nav: Nav }) {
  const { state, t, lang, actions } = useStore();
  const layout = useLayout();
  const [kind, setKind] = useState<'expense' | 'income' | 'withdrawal'>('expense');
  const [digits, setDigits] = useState('');
  const [category, setCategory] = useState<CategoryId>('food');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [merchant, setMerchant] = useState('');
  const [quick, setQuick] = useState('');
  const [parsedHint, setParsedHint] = useState<string | null>(null);

  const amount = Number(digits || '0');
  const isWithdrawal = kind === 'withdrawal';
  const categories = kind === 'expense' ? SPEND_CATEGORIES : INCOME_CATEGORIES;
  const account = state.accounts.find((a) => a.id === accountId) ?? state.accounts[0];

  const press = (key: string) => {
    setParsedHint(null);
    if (key === '⌫') {
      setDigits((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '.') {
      setDigits((prev) => (prev.includes('.') ? prev : prev === '' ? '0.' : `${prev}.`));
      return;
    }
    setDigits((prev) => {
      const next = prev === '0' ? key : prev + key;
      if (next.includes('.')) {
        const [, frac] = next.split('.');
        if (frac && frac.length > 2) return prev;
      }
      return next.length > 9 ? prev : next;
    });
  };

  const readQuick = () => {
    if (!quick.trim()) return;
    const parsed = parseExpenseSentence(quick);
    if (parsed.amount) setDigits(String(parsed.amount));
    if (parsed.category) setCategory(parsed.category);
    if (parsed.kind === 'income') setKind('income');
    if (parsed.merchant) setMerchant(parsed.merchant);
    if (parsed.note && !note) setNote(parsed.note);
    setParsedHint(
      [parsed.amount ? String(parsed.amount) : null, parsed.currency ?? account?.currency, t(`cat.${parsed.category}` as 'cat.food')]
        .filter(Boolean)
        .join(' · ')
    );
  };

  const save = () => {
    if (!amount || !account) return;
    actions.addTxn({
      amount,
      currency: account.currency,
      kind,
      category: kind === 'withdrawal' ? 'other' : category,
      accountId: account.id,
      note,
      merchant: merchant || note || undefined,
      source: quick.trim() ? 'voice' : 'manual',
    });
    nav.back();
  };

  const disabled = amount <= 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={[styles.header, { flexDirection: layout.row }]}>
        <Pressable onPress={nav.back} style={styles.closeBtn} hitSlop={8}>
          <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
        </Pressable>
        <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
          {kind === 'expense' ? t('addExpenseTitle') : kind === 'income' ? t('addIncomeTitle') : t('addWithdrawalTitle')}
        </Text>
        <Pressable
          onPress={disabled ? undefined : save}
          style={[styles.saveBtn, disabled && { opacity: 0.4 }]}
        >
          <Text weight="semibold" size={14} color={colors.white}>
            {t('save')}
          </Text>
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
        <View style={[styles.segmented, { flexDirection: layout.row }]}>
          {(['expense', 'income', 'withdrawal'] as const).map((option) => {
            const active = option === kind;
            return (
              <Pressable
                key={option}
                onPress={() => {
                  setKind(option);
                  setCategory(option === 'expense' ? 'food' : option === 'income' ? 'salary' : 'other');
                }}
                style={[styles.segment, active && styles.segmentActive]}
              >
                <Text size={13} weight={active ? 'semibold' : 'medium'} color={active ? colors.ink : colors.muted}>
                  {t(option)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ alignItems: 'center', gap: 4 }}>
          <Text size={12} color={colors.muted}>
            {account ? `${CURRENCIES[account.currency].code} · ${account.name}` : ''}
          </Text>
          <View style={{ flexDirection: layout.row, alignItems: 'flex-end', gap: 6 }}>
            <Text weight="bold" size={44} color={amount > 0 ? colors.ink : colors.faint} style={{ letterSpacing: -1.5 }}>
              {digits || '0'}
            </Text>
          </View>
        </View>

        <Card style={{ gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
            <MaterialCommunityIcons name="lightning-bolt-outline" size={18} color={colors.primary} />
            <Text weight="semibold" size={13} style={{ flex: 1 }}>
              {t('quickEntry')}
            </Text>
          </View>
          <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Field
                placeholder={isWithdrawal ? t('quickEntryHintWithdrawal') : t('quickEntryHint')}
                value={quick}
                onChangeText={setQuick}
                onSubmitEditing={readQuick}
                returnKeyType="done"
              />
            </View>
            <Pressable onPress={readQuick} style={styles.readBtn}>
              <MaterialCommunityIcons name="arrow-right" size={18} color={colors.primary} />
            </Pressable>
          </View>
          {parsedHint ? (
            <Text size={12} color={colors.positive} align={layout.textAlign}>
              {t('parsed')}: {parsedHint}
            </Text>
          ) : null}
        </Card>

        {isWithdrawal ? (
          <Card tone="muted">
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <MaterialCommunityIcons name="cash-minus" size={18} color={colors.inkSoft} />
              <Text size={12} color={colors.muted} style={{ flex: 1 }} align={layout.textAlign}>
                {t('withdrawalHint')}
              </Text>
            </View>
          </Card>
        ) : (
        <View style={{ gap: spacing.sm }}>
          <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
            {t('pickCategory')}
          </Text>
          <View style={styles.grid}>
            {categories.map((cat) => {
              const active = cat.id === category;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  style={[styles.gridItem, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                >
                  <View
                    style={[
                      styles.gridBadge,
                      { backgroundColor: active ? colors.white : categoryTint(cat.id) },
                    ]}
                  >
                    <MaterialCommunityIcons name={cat.icon as never} size={18} color={categoryColor(cat.id)} />
                  </View>
                  <Text size={10} align="center" numberOfLines={2} color={active ? colors.primary : colors.inkSoft}>
                    {t(`cat.${cat.id}` as 'cat.food')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        )}

        <View style={{ gap: spacing.sm }}>
          <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
            {t('account')}
          </Text>
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
            {state.accounts.map((acc) => {
              const active = acc.id === accountId;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(acc.id)}
                  style={[styles.accountChip, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                >
                  <View style={[styles.dot, { backgroundColor: acc.color }]} />
                  <Text size={12} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                    {acc.name} · {acc.currency}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Field label={t('note')} placeholder={t('notePlaceholder')} value={note} onChangeText={setNote} />
      </ScrollView>

      <View style={styles.keypadWrap}>
        <View style={styles.keypad}>
          {KEYS.map((key) => (
            <Pressable
              key={key}
              onPress={() => press(key)}
              style={({ pressed }) => [styles.key, pressed && { backgroundColor: colors.primaryFaint }]}
            >
              {key === '⌫' ? (
                <MaterialCommunityIcons name="backspace-outline" size={22} color={colors.inkSoft} />
              ) : (
                <Text weight="semibold" size={22}>
                  {key}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  saveBtn: {
    height: 36,
    paddingHorizontal: spacing.lg,
    borderRadius: 18,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmented: { backgroundColor: colors.primaryFaint, borderRadius: radius.md, padding: 4, gap: 4 },
  segment: { flex: 1, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.card },
  readBtn: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: {
    width: '23%',
    aspectRatio: 0.92,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: 4,
  },
  gridBadge: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  keypadWrap: {
    backgroundColor: colors.canvas,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xl,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  keypad: { flexDirection: 'row', flexWrap: 'wrap' },
  key: {
    width: '33.33%',
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
});
