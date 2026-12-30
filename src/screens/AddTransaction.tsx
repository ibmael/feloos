import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { PopIn } from '../components/motion';
import { Icon } from '../components/Icon';
import { colors, family, radius, spacing, themedStyles } from '../theme';
import { Button, Card, CategoryBadge, Chip, CountryBadge, Field, IconButton, Sheet, Segmented, Text, Toggle, useKeyboardHeight, useLayout, type IconName } from '../components/ui';
import { DateField } from '../components/DateField';
import { Rosette } from '../components/Rosette';
import { cashFor, useStore } from '../store';
import { categoryColor, categoryIcon, SPEND_CATEGORIES, INCOME_CATEGORIES, type CategoryId } from '../lib/categories';
import { CURRENCIES, CURRENCY_CODES, currencyToken, formatMoney, typedAmount, type CurrencyCode } from '../lib/money';
import { frequentCategories, usualAmounts } from '../lib/selectors';
import { isoDate } from '../lib/dates';
import type { Capture, Txn } from '../types';
import type { Nav } from '../nav';

/** Categories shown before "more": with it they fill two rows. */
const FIRST = 7;

export function AddTransaction({ nav, capture, savedTxn, startCategory }: { nav: Nav; capture?: Capture; savedTxn?: Txn; startCategory?: CategoryId }) {
  const { state, t, lang, num, actions } = useStore();
  const layout = useLayout();
  const { width, fontScale } = useWindowDimensions();
  const keyboard = useKeyboardHeight();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const original = capture ?? savedTxn;
  const isReview = Boolean(original);
  const [kind, setKind] = useState<Txn['kind']>(original?.kind ?? 'expense');
  // A saved record keeps the currency it was paid in.
  const [digits, setDigits] = useState(original ? String(Number(original.amount.toFixed(2))) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(original?.currency ?? state.settings.currency);
  const [category, setCategory] = useState<CategoryId | undefined>(original?.category ?? startCategory);
  const [choosing, setChoosing] = useState(!category);
  const [showAll, setShowAll] = useState(false);
  const matches = capture ? state.accounts.filter((a) => a.currency === capture.currency) : [];
  const [accountId, setAccountId] = useState(savedTxn?.accountId ?? (capture ? (matches.length === 1 ? matches[0].id : '') : state.accounts[0]?.id ?? ''));
  const [note, setNote] = useState(savedTxn?.note ?? capture?.source ?? '');
  const [merchant, setMerchant] = useState(original?.merchant ?? '');
  const [date, setDate] = useState(savedTxn?.date ?? (capture ? isoDate(new Date(capture.postedAt)) : isoDate(new Date())));
  const [outside, setOutside] = useState(Boolean(savedTxn?.pot));
  const [pot, setPot] = useState(savedTxn?.pot ?? '');
  const [home, setHome] = useState(Boolean(savedTxn?.household));
  // Where a withdrawal lands: the cash account unless he says otherwise.
  const [landed, setLanded] = useState<string | null | undefined>(savedTxn?.kind === 'withdrawal' ? savedTxn.toAccountId ?? null : undefined);
  const [sheet, setSheet] = useState<'currency' | 'account' | 'to' | 'note' | 'delete' | null>(null);
  const pots = [...new Set(state.txns.flatMap((txn) => txn.pot ? [txn.pot] : []))];

  const amount = Number(digits) || 0;
  // As typed, in the chosen currency: `money` would convert it to the main one.
  const typed = formatMoney(amount, currency, lang);
  const isWithdrawal = kind === 'withdrawal';
  const account = state.accounts.find((a) => a.id === accountId);
  const toId = landed === undefined ? cashFor(state.accounts, accountId) : landed === accountId ? undefined : landed ?? undefined;
  const toAccount = state.accounts.find((a) => a.id === toId);
  const needsCategory = !isWithdrawal && !category;
  const usual = category && !isWithdrawal && !isReview ? usualAmounts(state, category, currency) : [];

  const first = kind === 'expense' ? frequentCategories(state, FIRST) : INCOME_CATEGORIES.map((cat) => cat.id);
  const rest = SPEND_CATEGORIES.map((cat) => cat.id).filter((id) => !first.includes(id));
  const shown = kind === 'expense' && showAll ? [...first, ...rest] : first;

  const save = () => {
    if (!amount || !account || needsCategory) return;
    const entry = {
      amount,
      currency,
      date,
      kind,
      category: isWithdrawal || !category ? 'other' as const : category,
      accountId: account.id,
      note,
      merchant: merchant.trim() || (!isReview ? note.trim() : '') || undefined,
      pot: outside ? pot.trim() : undefined,
      source: 'manual' as const,
      household: kind === 'expense' && home,
      toAccountId: isWithdrawal ? toAccount?.id ?? null : undefined,
    };
    if (savedTxn) {
      actions.updateTxn(savedTxn.id, entry);
      actions.showToast({ tone: 'done', title: t('captureAddedToast') });
    } else if (capture) {
      actions.acceptCapture(capture.id, entry);
      actions.showToast({ tone: 'done', sound: kind === 'income' ? 'income' : 'spend', title: t('captureAddedToast') });
    } else actions.addTxn(entry);
    nav.back();
  };

  // The button says what is still missing instead of just going grey.
  const missing = amount <= 0 ? t('typeAmount') : needsCategory ? t('pickCategory') : !account ? t('account') : outside && !pot.trim() ? t('txnPotName') : null;

  // The panel, less its padding, the category disc and the currency button.
  const amountSize = Math.min(54, Math.floor((Math.min(width, 680) - 230) / (Math.max(1, digits.length) * 0.7 * Math.max(1, fontScale))));

  const detail = (icon: IconName, label: string, value: string, onPress: () => void, line: boolean) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} style={[styles.detail, line && styles.detailLine, { flexDirection: layout.row }]}>
      <Icon name={icon} weight="duotone" size={23} color={colors.primary} />
      <Text size={15}>{label}</Text>
      <Text size={15} weight="semibold" numberOfLines={1} style={{ flex: 1, textAlign: layout.isRTL ? 'left' : 'right' }}>{value}</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={styles.panel}>
        <Rosette id="add" size={320} style={[{ top: -80 }, layout.isRTL ? { left: -120 } : { right: -120 }]} />
        <View style={[styles.header, { flexDirection: layout.row }]}>
          <IconButton icon="close" accessibilityLabel={t('close')} onPress={nav.back} color={colors.onBrand} background={colors.onBrandSoft} />
          <Text weight="semibold" size={17} color={colors.onBrand} style={{ flex: 1 }} align={isReview ? 'center' : layout.textAlign} numberOfLines={1}>
            {savedTxn ? t('editTxnTitle') : capture ? t('captureReview') : kind === 'expense' ? t('addExpenseTitle') : kind === 'income' ? t('addIncomeTitle') : t('addWithdrawalTitle')}
          </Text>
          {isReview ? <View style={{ width: 48 }} /> : (
            <>
              <IconButton icon="microphone-outline" size={23} accessibilityLabel={t('voiceEntry')} onPress={() => nav.go('voice')} color={colors.onBrand} background={colors.onBrandSoft} />
              <IconButton icon="camera-outline" size={23} accessibilityLabel={t('scanReceipt')} onPress={() => nav.go('receipt')} color={colors.onBrand} background={colors.onBrandSoft} />
            </>
          )}
        </View>

        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
          {isWithdrawal ? <CategoryBadge icon="cash-minus" color={colors.onBrand} size={60} /> : (
            <Pressable onPress={() => setChoosing(!choosing || !category)} accessibilityRole="button" accessibilityLabel={category ? t('changeCategory') : t('pickCategory')}>
              {category ? <PopIn key={category}><CategoryBadge icon={categoryIcon(category)} color={categoryColor(category)} size={60} /></PopIn> : (
                <View style={styles.noCategory}><Icon name="shape-outline" size={26} color={colors.onBrand} /></View>
              )}
            </Pressable>
          )}
          <View style={{ flex: 1 }}>
            <Text size={14} color={colors.onBrandMuted} align={layout.textAlign} numberOfLines={1}>
              {isWithdrawal ? t('withdrawal') : category ? t(`cat.${category}` as 'cat.food') : t('pickCategory')}
            </Text>
            <TextInput
              ref={input}
              value={digits}
              onChangeText={(next) => setDigits((before) => typedAmount(next, before))}
              keyboardType="decimal-pad"
              autoFocus={!isReview && Boolean(startCategory)}
              placeholder="0"
              placeholderTextColor={colors.onBrandMuted}
              selectionColor={colors.coin}
              accessibilityLabel={t('amount')}
              style={[styles.amount, { fontSize: amountSize, textAlign: layout.textAlign }]}
            />
          </View>
          <Pressable onPress={() => setSheet('currency')} accessibilityRole="button" accessibilityLabel={`${t('pickCurrency')}: ${lang === 'ar' ? CURRENCIES[currency].ar : CURRENCIES[currency].en}`} style={[styles.currency, { flexDirection: layout.row }]}>
            <Text weight="semibold" size={16} color={colors.onBrand}>{currencyToken(currency, lang)}</Text>
            <Icon name="chevron-down" size={20} color={colors.onBrand} />
          </Pressable>
        </View>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.lg }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Segmented
          options={(['expense', 'income', 'withdrawal'] as const).map((option) => ({ value: option, label: t(option) }))}
          value={kind}
          onChange={(option) => {
            if (option === kind) return;
            setKind(option);
            setCategory(undefined);
            setChoosing(true);
          }}
        />

        {isWithdrawal ? (
          <Text size={14} color={colors.muted} align={layout.textAlign}>{t(toAccount ? 'withdrawalMoved' : 'withdrawalHint')}</Text>
        ) : choosing ? (
          <View style={[styles.grid, { flexDirection: layout.row }]}>
            {shown.map((id) => (
              <Pressable
                key={id}
                onPress={() => { setCategory(id); setChoosing(false); if (!digits) input.current?.focus(); }}
                accessibilityRole="button"
                accessibilityState={{ selected: id === category }}
                style={[styles.gridItem, id === category && { backgroundColor: colors.primarySoft }]}
              >
                <CategoryBadge icon={categoryIcon(id)} color={categoryColor(id)} size={50} />
                <Text size={12} weight="medium" align="center" numberOfLines={2}>{t(`cat.${id}` as 'cat.food')}</Text>
              </Pressable>
            ))}
            {kind === 'expense' && !showAll ? (
              <Pressable onPress={() => setShowAll(true)} accessibilityRole="button" style={styles.gridItem}>
                <View style={styles.more}><Icon name="dots-horizontal" weight="bold" size={26} color={colors.ink} /></View>
                <Text size={12} weight="medium" align="center">{t('moreCategories')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : usual.length ? (
          <View style={{ gap: spacing.sm }}>
            <Text size={14} color={colors.muted} align={layout.textAlign}>{t('usualAmounts')}</Text>
            <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
              {usual.map((value) => {
                const active = value === amount;
                return (
                  <Pressable key={value} onPress={() => setDigits(String(value))} accessibilityRole="button" accessibilityState={{ selected: active }} style={[styles.usual, active && { backgroundColor: colors.primaryButton }]}>
                    <Text weight="semibold" size={16} color={active ? colors.onPrimary : colors.ink}>{num(value, 2)}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {detail('wallet-outline', t('account'), account?.name ?? t('addNote'), () => setSheet('account'), false)}
          {isWithdrawal ? detail('cash', t('withdrawTo'), toAccount?.name ?? t('withdrawNowhere'), () => setSheet('to'), true) : null}
          <View style={styles.detailLine}><DateField plain label={t('txnDate')} value={date} onChange={setDate} /></View>
          {detail('pencil-outline', t('note'), note.trim() || t('addNote'), () => setSheet('note'), true)}
          {kind === 'expense' && (state.household.enabled || home) ? (
            <View style={[styles.detail, styles.detailLine, { flexDirection: layout.row }]}>
              <Icon name="home-heart" weight="duotone" size={23} color={colors.primary} />
              <Text size={15} style={{ flex: 1 }} align={layout.textAlign}>{t('forHome')}</Text>
              <Toggle label={t('forHome')} value={home} onChange={setHome} />
            </View>
          ) : null}
        </Card>

        {isReview ? (
          <>
            <Field label={t('captureMerchant')} value={merchant} onChangeText={setMerchant} />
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
          </>
        ) : null}
        {savedTxn && !isWithdrawal && !savedTxn.pot ? (
          <Button
            label={t('repeatToday')}
            variant="soft"
            icon="plus"
            onPress={() => {
              actions.addTxn({ ...savedTxn, date: undefined, source: 'manual' });
              nav.back();
            }}
          />
        ) : null}
        {savedTxn ? <Button label={t('delete')} variant="danger" icon="trash-can-outline" onPress={() => setSheet('delete')} /> : null}
      </ScrollView>

      {/* Within the thumb's reach, and riding on top of the phone's keyboard. */}
      <View style={[styles.footer, { marginBottom: keyboard }]}>
        <Button label={missing ?? t('saveAmount', { amount: typed })} disabled={missing !== null} onPress={save} />
      </View>

      <Sheet visible={sheet === 'currency'} onClose={() => setSheet(null)} title={t('pickCurrency')} icon="currency-usd">
        <View style={{ gap: spacing.sm }}>
          {CURRENCY_CODES.map((code) => (
            <Pressable key={code} onPress={() => { setCurrency(code); setSheet(null); }} accessibilityRole="button" accessibilityState={{ selected: code === currency }} style={[styles.option, code === currency && styles.optionOn, { flexDirection: layout.row }]}>
              <CountryBadge code={CURRENCIES[code].country} size={26} />
              <Text weight="medium" size={16} style={{ flex: 1 }} align={layout.textAlign}>{lang === 'ar' ? CURRENCIES[code].ar : CURRENCIES[code].en}</Text>
              <Text size={14} color={colors.muted}>{currencyToken(code, lang)}</Text>
              {code === currency ? <Icon name="check-circle" weight="fill" size={22} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === 'account'} onClose={() => setSheet(null)} title={t('account')} icon="wallet-outline">
        <View style={{ gap: spacing.sm }}>
          {state.accounts.map((entry) => (
            <Pressable key={entry.id} onPress={() => { setAccountId(entry.id); setSheet(null); }} accessibilityRole="button" accessibilityState={{ selected: entry.id === accountId }} style={[styles.option, entry.id === accountId && styles.optionOn, { flexDirection: layout.row }]}>
              <View style={[styles.dot, { backgroundColor: entry.color }]} />
              <Text weight="medium" size={16} style={{ flex: 1 }} align={layout.textAlign}>{entry.name}</Text>
              <Text size={14} color={colors.muted}>{currencyToken(entry.currency, lang)}</Text>
              {entry.id === accountId ? <Icon name="check-circle" weight="fill" size={22} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === 'to'} onClose={() => setSheet(null)} title={t('withdrawTo')} icon="cash">
        <View style={{ gap: spacing.sm }}>
          {[...state.accounts.filter((entry) => entry.id !== accountId), null].map((entry) => (
            <Pressable key={entry?.id ?? 'none'} onPress={() => { setLanded(entry?.id ?? null); setSheet(null); }} accessibilityRole="button" accessibilityState={{ selected: entry?.id === toAccount?.id }} style={[styles.option, entry?.id === toAccount?.id && styles.optionOn, { flexDirection: layout.row }]}>
              <View style={[styles.dot, { backgroundColor: entry?.color ?? colors.borderStrong }]} />
              <Text weight="medium" size={16} style={{ flex: 1 }} align={layout.textAlign}>{entry?.name ?? t('withdrawNowhere')}</Text>
              {entry?.id === toAccount?.id ? <Icon name="check-circle" weight="fill" size={22} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={sheet === 'note'} onClose={() => setSheet(null)} title={t('note')} icon="pencil-outline" footer={<Button label={t('save')} onPress={() => setSheet(null)} />}>
        <Field placeholder={t('notePlaceholder')} accessibilityLabel={t('note')} value={note} onChangeText={setNote} autoFocus returnKeyType="done" onSubmitEditing={() => setSheet(null)} />
      </Sheet>

      {savedTxn ? (
        <Sheet
          title={t('txnDeleteTitle')}
          visible={sheet === 'delete'}
          onClose={() => setSheet(null)}
          footer={
            <View style={{ gap: spacing.sm }}>
              <Button label={t('delete')} variant="danger" icon="trash-can-outline" onPress={() => { actions.removeTxn(savedTxn.id); nav.back(); }} />
              <Button label={t('cancel')} variant="ghost" onPress={() => setSheet(null)} />
            </View>
          }
        >
          <Text size={15} align={layout.textAlign}>{t('txnDeleteBody')}</Text>
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  panel: { backgroundColor: colors.brand, paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  header: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  noCategory: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.onBrand, alignItems: 'center', justifyContent: 'center' },
  amount: { width: '100%', height: 70, padding: 0, fontFamily: family('bold'), color: colors.onBrand, letterSpacing: -1, outlineWidth: 0, outlineStyle: 'solid' },
  currency: { height: 48, borderRadius: 18, paddingHorizontal: spacing.md, gap: 2, alignItems: 'center', backgroundColor: colors.onBrandSoft },
  grid: { flexWrap: 'wrap', rowGap: spacing.md },
  gridItem: { width: '25%', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 2, borderRadius: radius.md },
  more: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  usual: { flex: 1, height: 48, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  detail: { alignItems: 'center', gap: spacing.md, minHeight: 54 },
  detailLine: { borderTopWidth: 1, borderTopColor: colors.border },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm, width: '100%', maxWidth: 680, alignSelf: 'center' },
  option: { alignItems: 'center', gap: spacing.md, minHeight: 58, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border },
  optionOn: { borderColor: colors.primary, backgroundColor: colors.primaryFaint },
  dot: { width: 14, height: 14, borderRadius: 7 },
}));
