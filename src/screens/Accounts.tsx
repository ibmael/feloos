import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, CountryBadge, Field, Header, Screen, Sheet, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { accountBalance, netWorth } from '../lib/selectors';
import { CURRENCIES, CURRENCY_CODES, rateLine, type CurrencyCode } from '../lib/money';
import type { AccountKind } from '../types';
import type { Nav } from '../nav';

const KINDS: { id: AccountKind; icon: string }[] = [
  { id: 'bank', icon: 'bank-outline' },
  { id: 'wallet', icon: 'cellphone' },
  { id: 'cash', icon: 'cash' },
  { id: 'card', icon: 'credit-card-outline' },
];

export function Accounts({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('bank');
  const [currency, setCurrency] = useState<CurrencyCode>(state.settings.currency);
  const [opening, setOpening] = useState('');
  const [adjust, setAdjust] = useState<string | null>(null);
  const [adjustText, setAdjustText] = useState('');

  // Recording the difference keeps the history honest: nothing is rewritten, and the
  // balance lands exactly where he says it is.
  const applyAdjust = () => {
    if (!adjust) return;
    const account = state.accounts.find((entry) => entry.id === adjust);
    if (!account) return;
    const typed = Number(adjustText.replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(typed)) return;
    const current = accountBalance(state, account.id);
    const difference = Number((typed - current).toFixed(2));
    if (Math.abs(difference) < 0.01) {
      setAdjust(null);
      actions.showToast({ tone: 'info', title: t('adjustBalance'), body: t('adjustBalanceNoChange') });
      return;
    }
    actions.addTxn({
      amount: Math.abs(difference),
      currency: account.currency,
      kind: difference > 0 ? 'income' : 'expense',
      category: 'other',
      accountId: account.id,
      note: t('adjustBalanceNote'),
    });
    setAdjust(null);
  };

  const base = state.settings.currency;
  const total = netWorth(state);

  const submit = () => {
    if (!name.trim()) return;
    actions.addAccount({
      name: name.trim(),
      kind,
      currency,
      opening: Number(opening.replace(/[^\d.-]/g, '')) || 0,
    });
    setName('');
    setOpening('');
    setSheetOpen(false);
  };

  return (
    <Screen>
      <Header title={t('accountsTitle')} subtitle={t('accountsSub')} onBack={nav.back} large />

      <Card style={{ gap: 4 }}>
        <Text size={12} color={colors.muted} align={layout.textAlign}>
          {t('totalIn', { currency: CURRENCIES[base].code })}
        </Text>
        <Text weight="bold" size={30} style={{ letterSpacing: -0.8 }}>
          {money(total, base, { decimals: 0 })}
        </Text>
      </Card>

      <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
        {state.accounts.map((account) => {
          const balance = accountBalance(state, account.id);
          return (
            <Card key={account.id} style={{ gap: spacing.md }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <View style={[styles.badge, { backgroundColor: `${account.color}1A` }]}>
                  <MaterialCommunityIcons
                    name={(KINDS.find((k) => k.id === account.kind)?.icon ?? 'bank-outline') as never}
                    size={18}
                    color={account.color}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="semibold" size={14} align={layout.textAlign}>
                    {account.name}
                  </Text>
                  <Text size={11} color={colors.muted} align={layout.textAlign}>
                    {t(`kind${account.kind.charAt(0).toUpperCase()}${account.kind.slice(1)}` as 'kindBank')} · {account.currency}
                  </Text>
                </View>
                <View style={{ alignItems: layout.isRTL ? 'flex-start' : 'flex-end' }}>
                  <Text weight="semibold" size={15}>
                    {money(balance, account.currency, { decimals: 0 })}
                  </Text>

                </View>
                <Pressable
                  onPress={() => {
                    setAdjust(account.id);
                    setAdjustText(String(Number(balance.toFixed(2))));
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('adjustBalance')}: ${account.name}`}
                >
                  <MaterialCommunityIcons name="scale-balance" size={18} color={colors.primary} />
                </Pressable>
                {state.accounts.length > 1 ? (
                  <Pressable onPress={() => actions.removeAccount(account.id)} hitSlop={8}>
                    <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.faint} />
                  </Pressable>
                ) : null}
              </View>
            </Card>
          );
        })}
      </View>

      <Button label={t('addAccount')} icon="plus" variant="soft" onPress={() => setSheetOpen(true)} style={{ marginTop: spacing.lg }} />

      <Card style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <MaterialCommunityIcons name="swap-horizontal" size={18} color={colors.primary} />
          <Text weight="semibold" size={14} style={{ flex: 1 }} align={layout.textAlign}>
            {t('rates')}
          </Text>
        </View>
        {CURRENCY_CODES.filter((code) => code !== base).map((code) => (
          <View key={code} style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6 }}>
              <CountryBadge code={CURRENCIES[code].country} size={16} />
              <Text size={12} color={colors.inkSoft}>
                {lang === 'ar' ? CURRENCIES[code].ar : CURRENCIES[code].en}
              </Text>
            </View>
            <Text size={12} weight="medium" color={colors.muted}>
              {t('rateOf', {
                from: CURRENCIES[code].code,
                rate: rateLine(code, base).toFixed(rateLine(code, base) > 20 ? 1 : 3),
                to: CURRENCIES[base].code,
              })}
            </Text>
          </View>
        ))}
        <Text size={11} color={colors.faint} align={layout.textAlign}>
          {t('ratesHint')}
        </Text>
      </Card>

      <Sheet
        visible={adjust !== null}
        onClose={() => setAdjust(null)}
        title={t('adjustBalanceTitle')}
        footer={<Button label={t('save')} onPress={applyAdjust} />}
      >
        <View style={{ gap: spacing.md }}>
          <Text size={13} color={colors.inkSoft} align={layout.textAlign}>
            {t('adjustBalanceBody')}
          </Text>
          <Field
            label={t('adjustBalanceField')}
            keyboardType="decimal-pad"
            value={adjustText}
            onChangeText={setAdjustText}
          />
        </View>
      </Sheet>

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('newAccount')}
        footer={<Button label={t('save')} onPress={submit} />}
      >
        <View style={{ gap: spacing.lg }}>
          <Field label={t('accountName')} value={name} onChangeText={setName} placeholder={t('accountName')} />
          <View style={{ gap: spacing.sm }}>
            <Text size={13} weight="medium" color={colors.muted} align={layout.textAlign}>
              {t('account')}
            </Text>
            <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
              {KINDS.map((item) => {
                const active = item.id === kind;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setKind(item.id)}
                    style={[styles.kind, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon as never}
                      size={18}
                      color={active ? colors.primary : colors.muted}
                    />
                    <Text size={11} color={active ? colors.primary : colors.inkSoft} weight={active ? 'semibold' : 'medium'}>
                      {t(`kind${item.id.charAt(0).toUpperCase()}${item.id.slice(1)}` as 'kindBank')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <View style={{ gap: spacing.sm }}>
            <Text size={13} weight="medium" color={colors.muted} align={layout.textAlign}>
              {t('currency')}
            </Text>
            <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
              {CURRENCY_CODES.map((code) => {
                const active = code === currency;
                return (
                  <Pressable
                    key={code}
                    onPress={() => setCurrency(code)}
                    style={[styles.currency, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                  >
                    <CountryBadge code={CURRENCIES[code].country} size={16} />
                    <Text size={12} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                      {code}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Field
            label={t('openingBalance')}
            value={opening}
            onChangeText={setOpening}
            keyboardType="numeric"
            placeholder="0"
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  kind: {
    flex: 1,
    height: 62,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  currency: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
}));
