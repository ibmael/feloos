import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { colors, radius, spacing, themedStyles } from '../theme';
import { AddTile, Button, Card, CategoryBadge, CountryBadge, Field, IconButton, Sheet, Text, useLayout } from '../components/ui';
import { SummaryText } from '../components/SummaryPanel';
import { useStore } from '../store';
import { accountBalance, netWorth } from '../lib/selectors';
import { CURRENCIES, CURRENCY_CODES, formatMoney, parseAmount, rateLine, type CurrencyCode } from '../lib/money';
import type { Account, AccountKind } from '../types';
import { SubPage } from '../components/SubPage';
import type { Nav } from '../nav';

const KINDS: { id: AccountKind; icon: IconName }[] = [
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
  const [removing, setRemoving] = useState<Account | null>(null);
  const [adjustText, setAdjustText] = useState('');

  // Recording the difference keeps the history honest: nothing is rewritten, and the
  // balance lands exactly where he says it is.
  // An empty field is not a balance of zero.
  const typed = parseAmount(adjustText);
  const applyAdjust = () => {
    if (!adjust || typed === null) return;
    const account = state.accounts.find((entry) => entry.id === adjust);
    if (!account) return;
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
      opening: parseAmount(opening) ?? 0,
    });
    setName('');
    setOpening('');
    setSheetOpen(false);
  };

  return (
    <SubPage
      id="accounts"
      title={t('accountsTitle')}
      onBack={nav.back}
      hero={<SummaryText danger={total < 0} label={t('totalIn', { currency: CURRENCIES[base].code })} value={money(total, base, { decimals: 0 })} />}
    >

      <View style={{ gap: spacing.md }}>
        {state.accounts.map((account) => {
          const balance = accountBalance(state, account.id);
          return (
            <Card key={account.id} style={{ gap: spacing.md }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
                <CategoryBadge icon={KINDS.find((k) => k.id === account.kind)?.icon ?? 'bank-outline'} color={account.color} size={46} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="semibold" size={16} align={layout.textAlign} numberOfLines={1}>
                    {account.name}
                  </Text>
                  <Text size={12} color={colors.muted} align={layout.textAlign}>
                    {t(`kind${account.kind.charAt(0).toUpperCase()}${account.kind.slice(1)}` as 'kindBank')} · {lang === 'ar' ? CURRENCIES[account.currency].ar : CURRENCIES[account.currency].en}
                  </Text>
                </View>
                <IconButton
                  icon="pencil-outline"
                  color={colors.primary}
                  background={colors.primaryFaint}
                  accessibilityLabel={`${t('adjustBalance')}: ${account.name}`}
                  onPress={() => {
                    setAdjust(account.id);
                    setAdjustText(String(Number(balance.toFixed(2))));
                  }}
                />
                {state.accounts.length > 1 ? (
                  <IconButton icon="trash-can-outline" color={colors.muted} background={colors.cardMuted} onPress={() => setRemoving(account)} accessibilityLabel={t('removeNamed', { name: account.name })} />
                ) : null}
              </View>
              {/* In the account's own currency: this is the number to check against the bank. */}
              <View style={{ flexDirection: layout.row, alignItems: 'baseline', flexWrap: 'wrap', columnGap: spacing.sm }}>
                <Text weight="bold" size={26} color={balance < 0 ? colors.danger : colors.ink}>
                  {formatMoney(balance, account.currency, lang, { decimals: 0 })}
                </Text>
                {account.currency !== base ? (
                  <Text size={13} color={colors.muted}>
                    ≈ {money(balance, account.currency, { decimals: 0 })}
                  </Text>
                ) : null}
              </View>
            </Card>
          );
        })}
      </View>

      <View style={{ marginTop: spacing.md }}><AddTile label={t('addAccount')} onPress={() => setSheetOpen(true)} /></View>

      <Card style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <Icon name="swap-horizontal" size={18} color={colors.primary} />
          <Text weight="semibold" size={14} style={{ flex: 1 }} align={layout.textAlign}>
            {t('rates')}
          </Text>
        </View>
        {CURRENCY_CODES.filter((code) => code !== base).map((code) => (
          <View key={code} style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center', minHeight: 32 }}>
            <View style={{ flex: 1, flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <CountryBadge code={CURRENCIES[code].country} size={20} />
              <Text size={14} color={colors.ink} style={{ flex: 1 }} align={layout.textAlign} numberOfLines={1}>
                {lang === 'ar' ? CURRENCIES[code].ar : CURRENCIES[code].en}
              </Text>
            </View>
            <Text size={14} weight="medium" color={colors.muted}>
              {t('rateOf', {
                from: CURRENCIES[code].code,
                rate: rateLine(code, base).toFixed(rateLine(code, base) > 20 ? 1 : 3),
                to: CURRENCIES[base].code,
              })}
            </Text>
          </View>
        ))}
        <Text size={12} color={colors.faint} align={layout.textAlign}>
          {t('ratesHint')}
        </Text>
      </Card>

      <Sheet
        visible={adjust !== null}
        onClose={() => setAdjust(null)}
        title={t('adjustBalanceTitle')} icon="scale-balance"
        footer={<Button label={typed === null ? t('typeAmount') : t('save')} disabled={typed === null} onPress={applyAdjust} />}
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
        title={t('newAccount')} icon="bank-outline"
        footer={<Button label={name.trim() ? t('save') : t('typeName')} disabled={!name.trim()} onPress={submit} />}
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
                    <Icon
                      name={item.icon}
                      size={18}
                      color={active ? colors.primary : colors.muted}
                    />
                    <Text size={12} color={active ? colors.primary : colors.inkSoft} weight={active ? 'semibold' : 'medium'}>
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
      <Sheet
        visible={removing !== null}
        onClose={() => setRemoving(null)}
        title={removing ? t('accountRemoveTitle', { name: removing.name }) : undefined} icon="trash-can-outline" tone="danger"
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button variant="danger" icon="trash-can-outline" label={t('delete')} onPress={() => { if (removing) actions.removeAccount(removing.id); setRemoving(null); }} />
            <Button variant="ghost" label={t('cancel')} onPress={() => setRemoving(null)} />
          </View>
        }
      >
        <Text size={15} color={colors.inkSoft} align={layout.textAlign}>
          {t('accountRemoveBody', { count: removing ? state.txns.filter((txn) => txn.accountId === removing.id).length : 0 })}
        </Text>
      </Sheet>
    </SubPage>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  kind: {
    flex: 1,
    height: 62,
    borderRadius: radius.md,
    borderWidth: 1.5,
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
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
}));
