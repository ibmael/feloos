import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, Chip, Field, Sheet, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { CATEGORIES, categoryColor, categoryIcon, categoryTint, SPEND_CATEGORIES, INCOME_CATEGORIES, type CategoryId } from '../lib/categories';
import { parseExpenseSentence } from '../lib/parseExpense';
import { CURRENCIES, parseAmount, type CurrencyCode } from '../lib/money';
import type { Capture, Txn } from '../types';
import type { Nav } from '../nav';
import { convert } from '../lib/money';
import { DateField } from '../components/DateField';
import { isoDate } from '../lib/dates';

export function AddTransaction({ nav, capture, savedTxn, focusAmount }: { nav: Nav; capture?: Capture; savedTxn?: Txn; focusAmount?: boolean }) {
  const { state, t, lang, actions } = useStore();
  const layout = useLayout();
  const original = capture ?? savedTxn;
  const isReview = Boolean(original);
  const [kind, setKind] = useState<Txn['kind']>(original?.kind ?? 'expense');
  const [digits, setDigits] = useState(original ? String(convert(original.amount, original.currency, state.settings.currency)) : '');
  const [entryCurrency, setEntryCurrency] = useState<CurrencyCode | undefined>(original ? state.settings.currency : undefined);
  const [category, setCategory] = useState<CategoryId>(original?.category ?? 'food');
  const matches = capture ? state.accounts.filter((a) => a.currency === capture.currency) : [];
  const [accountId, setAccountId] = useState(savedTxn?.accountId ?? (capture ? (matches.length === 1 ? matches[0].id : '') : state.accounts[0]?.id ?? ''));
  const [note, setNote] = useState(savedTxn?.note ?? capture?.source ?? '');
  const [merchant, setMerchant] = useState(original?.merchant ?? '');
  const [date, setDate] = useState(savedTxn?.date ?? (capture ? isoDate(new Date(capture.postedAt)) : isoDate(new Date())));
  const [outside, setOutside] = useState(Boolean(savedTxn?.pot));
  const [pot, setPot] = useState(savedTxn?.pot ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pots = [...new Set(state.txns.flatMap((txn) => txn.pot ? [txn.pot] : []))];
  const [quick, setQuick] = useState('');
  const [parsedHint, setParsedHint] = useState<string | null>(null);

  const amount = /^[0-9٠-٩۰-۹]+(?:[.,٫][0-9٠-٩۰-۹]{1,2})?$/.test(digits) ? parseAmount(digits.replace(',', '.')) ?? 0 : 0;
  const isWithdrawal = kind === 'withdrawal';
  const categories = kind === 'expense' ? SPEND_CATEGORIES : INCOME_CATEGORIES;
  const account = state.accounts.find((a) => a.id === accountId) ?? (isReview ? undefined : state.accounts[0]);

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
    const input = {
      amount,
      currency: entryCurrency ?? state.settings.currency,
      date,
      kind,
      category: kind === 'withdrawal' ? 'other' as const : category,
      accountId: account.id,
      note,
      merchant: merchant.trim() || (!isReview ? note : '') || undefined,
      pot: outside ? pot.trim() : undefined,
      source: quick.trim() ? 'voice' as const : 'manual' as const,
    };
    if (savedTxn) {
      actions.updateTxn(savedTxn.id, input);
      actions.showToast({ tone: 'info', title: t('captureAddedToast') });
    } else if (capture) {
      actions.acceptCapture(capture.id, input);
      actions.showToast({ tone: 'info', title: t('captureAddedToast') });
    } else actions.addTxn(input);
    nav.back();
  };

  const disabled = !Number.isFinite(amount) || amount <= 0 || amount >= 100_000_000 || !account || (outside && !pot.trim());

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={[styles.header, { flexDirection: layout.row }]}>
        <Pressable onPress={nav.back} style={styles.closeBtn} hitSlop={8}>
          <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
        </Pressable>
        <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
          {savedTxn ? t('editTxnTitle') : capture ? t('captureReview') : kind === 'expense' ? t('addExpenseTitle') : kind === 'income' ? t('addIncomeTitle') : t('addWithdrawalTitle')}
        </Text>
        <Pressable
          accessibilityRole="button" accessibilityLabel={t('save')} accessibilityState={{ disabled }}
          onPress={disabled ? undefined : save}
          style={[
            styles.saveBtn,
            disabled && { backgroundColor: colors.cardMuted, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
          ]}
        >
          <Text weight="semibold" size={14} color={disabled ? colors.faint : colors.white}>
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
                  if (option !== kind) setCategory(option === 'expense' ? 'other' : option === 'income' ? 'unsortedIncome' : 'other');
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

        <Card style={{ gap: spacing.sm }}>
          <Text size={12} color={colors.muted} align={layout.textAlign}>
            {entryCurrency ?? state.settings.currency}{account ? ` · ${account.name}` : ''}
          </Text>
          <Field
            value={digits}
            onChangeText={(next) => {
              setParsedHint(null);
              const clean = next.replace(/[^0-9٠-٩۰-۹.,٫]/g, '');
              setDigits(clean);
            }}
            keyboardType="decimal-pad"
            placeholder="0"
            autoFocus={focusAmount} accessibilityLabel={t('amount')}
            placeholderSize={17}
            style={{ fontSize: 28, minHeight: 60 }}
          />
        </Card>

        {isReview ? (
          <>
            <View style={{ flexDirection: layout.row, gap: spacing.sm, flexWrap: 'wrap' }}>
              {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                <Chip key={code} label={code} active={entryCurrency === code} onPress={() => setEntryCurrency(code)} />
              ))}
            </View>
            <Field label={t('captureMerchant')} value={merchant} onChangeText={setMerchant} />
          </>
        ) : (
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
        )}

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
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <DateField label={t('txnDate')} value={date} onChange={setDate} />

        {isReview ? (
          <Card style={{ gap: spacing.sm }}>
            <Text weight="semibold" size={14} align={layout.textAlign}>{t('txnPot')}</Text>
            <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
              <Chip label={t('txnPersonal')} active={!outside} onPress={() => setOutside(false)} />
              <Chip label={t('txnOtherPot')} active={outside} onPress={() => setOutside(true)} />
            </View>
            {outside ? (
              <>
                <Text size={12} color={colors.muted} align={layout.textAlign}>{t('txnPotHint')}</Text>
                <Field label={t('txnPotName')} value={pot} onChangeText={setPot} maxLength={50} />
                {pots.length ? <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
                  {pots.map((name) => <Chip key={name} label={name} active={name === pot} onPress={() => setPot(name)} />)}
                </View> : null}
              </>
            ) : null}
          </Card>
        ) : null}
        <Field label={t('note')} placeholder={t('notePlaceholder')} value={note} onChangeText={setNote} />
        {savedTxn ? <Button label={t('delete')} variant="ghost" icon="trash-can-outline" onPress={() => setConfirmDelete(true)} /> : null}
      </ScrollView>
      {savedTxn ? <Sheet title={t('txnDeleteTitle')} visible={confirmDelete} onClose={() => setConfirmDelete(false)}
        footer={<Button label={t('delete')} onPress={() => { actions.removeTxn(savedTxn.id); nav.back(); }} />}>
        <Text size={13} align={layout.textAlign}>{t('txnDeleteBody')}</Text>
      </Sheet> : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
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
}));
