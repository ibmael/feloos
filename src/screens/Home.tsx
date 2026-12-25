import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Avatar, Button, Card, CategoryBadge, EmptyState, Progress, Screen, Text, useLayout, type IconName } from '../components/ui';
import { CountUp, FadeIn, PressScale } from '../components/motion';
import { ThemeToggle } from '../components/ThemeSwitch';
import { useStore } from '../store';
import { monthKey, monthLabel, dayLabel, monthRange, lastMonths } from '../lib/dates';
import { budgetUsage, incomeTotal, monthBudgetTotal, monthProjection, netWorth, spendTotal } from '../lib/selectors';
import { currencyToken } from '../lib/money';
import { categoryIcon, categoryColor, categoryTint } from '../lib/categories';
import type { Nav } from '../nav';

export function Home({ nav }: { nav: Nav }) {
  const { state, t, lang, money, num } = useStore();
  const layout = useLayout();
  const [month, setMonth] = useState(monthKey(new Date()));

  const months = useMemo(() => lastMonths(7), []);
  const range = useMemo(() => monthRange(month), [month]);
  const spent = spendTotal(state, range);
  const income = incomeTotal(state, range);
  const budgetTotal = monthBudgetTotal(state);
  const usage = budgetUsage(state, month);
  const overAlerts = usage.filter((u) => u.ratio >= (u.budget.alertAt ?? 80) / 100);
  const moneyOnHand = netWorth(state);
  const projection = monthProjection(state);

  const monthTxns = state.txns
    .filter((txn) => txn.date.startsWith(month))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    .slice(0, 5);

  // The currency always sits left of its number, so only the side they rest on changes.
  const amountSide = { flexDirection: 'row', justifyContent: layout.isRTL ? 'flex-end' : 'flex-start' } as const;

  // `months` runs from the newest back, so a step forward in time is a step down the list.
  const monthStep = (step: 1 | -1, label: string, icon: IconName) => {
    const target = months[months.indexOf(month) - step];
    return (
      <Pressable onPress={() => target && setMonth(target)} disabled={!target} hitSlop={12} accessibilityRole="button" accessibilityLabel={label}>
        <MaterialCommunityIcons name={icon} size={24} color={target ? colors.primary : colors.borderStrong} />
      </Pressable>
    );
  };

  return (
    <Screen padded={false}>
      <View style={[styles.topBar, { flexDirection: layout.row }]}>
        <Avatar uri={state.settings.avatar} name={state.settings.name} size={42} />
        <Text weight="bold" size={20} align={layout.textAlign} style={{ flex: 1 }} numberOfLines={1}>
          {state.settings.name.trim() ? t('greeting', { name: state.settings.name }) : t('greetingNoName')}
        </Text>
        <ThemeToggle onPress={nav.setTheme} />
      </View>

      <View style={styles.hero}>
        {/* The money he has right now: the sum of the accounts, which already follows
            every transaction and leaves pots out. */}
        <Pressable onPress={() => nav.go('accounts')} accessibilityRole="button">
          <Text size={14} color={colors.onBrandMuted} align={layout.textAlign}>
            {t('moneyHave')}
          </Text>
          <View style={[styles.amountRow, amountSide]}>
            <Text weight="bold" size={15} color={colors.onBrandMuted} style={{ marginBottom: layout.isRTL ? 14 : 8 }}>
              {currencyToken(state.settings.currency, lang)}
            </Text>
            <CountUp
              intro="balance"
              value={Math.abs(moneyOnHand)}
              format={(value) => `${moneyOnHand < 0 ? '−' : ''}${num(value, 0)}`}
              textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 46, letterSpacing: -1.2, color: moneyOnHand < 0 ? colors.onBrandDanger : colors.white }}
            />
          </View>
          {moneyOnHand < 0 ? (
            <Text size={12} color={colors.onBrandDanger} align={layout.textAlign}>
              {t('balanceNegative')}
            </Text>
          ) : null}
        </Pressable>

        {/* What the month ends with, clearly not the balance: it subtracts the bills
            still to come out. The bills themselves are listed one tap away. */}
        <Pressable onPress={() => nav.go('recurring')} accessibilityRole="button" style={{ gap: 2 }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
            <Text size={13} color={colors.onBrandMuted} align={layout.textAlign} style={{ flex: 1 }}>
              {t('projectedLeft')}
            </Text>
            <Text weight="semibold" size={15} color={projection.projected < 0 ? colors.onBrandDanger : colors.white}>
              {money(projection.projected, undefined, { decimals: 0 })}
            </Text>
          </View>
          {projection.uncounted.length ? (
            <Text size={12} color={colors.coin} align={layout.textAlign}>
              {t('projectedUncounted', { list: projection.uncounted.map((rule) => rule.title).join(layout.isRTL ? '، ' : ', ') })}
            </Text>
          ) : null}
        </Pressable>

        <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
          <Button label={t('addExpense')} icon="plus" variant="coin" onPress={() => nav.go('add')} style={{ flex: 1 }} />
          <PressScale onPress={() => nav.go('receipt')} accessibilityLabel={t('scanReceipt')} style={styles.scan}>
            <MaterialCommunityIcons name="camera-outline" size={22} color={colors.white} />
          </PressScale>
        </View>
      </View>

      {overAlerts.length ? (
        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Card style={{ backgroundColor: colors.warnSoft, borderColor: colors.warnSoft }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
              <MaterialCommunityIcons name="alert-outline" size={20} color={colors.warn} />
              <View style={{ flex: 1 }}>
                <Text weight="semibold" size={13} color={colors.warn} align={layout.textAlign}>
                  {overAlerts[0].ratio >= 1 ? t('overBudgetTitle') : t('budgetAlertTitle')}
                </Text>
                <Text size={12} color={colors.warn} align={layout.textAlign}>
                  {t('budgetAlertBody', {
                    percent: Math.round(overAlerts[0].ratio * 100),
                    category: t(`cat.${overAlerts[0].budget.category}` as 'cat.food'),
                  })}
                </Text>
              </View>
              <Pressable onPress={() => nav.go('budgets')} hitSlop={8}>
                <MaterialCommunityIcons name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={colors.warn} />
              </Pressable>
            </View>
          </Card>
        </View>
      ) : null}

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
        <Card style={{ padding: spacing.xl, gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', justifyContent: 'space-between' }}>
            <Text size={14} weight="medium" color={colors.muted} align={layout.textAlign} style={{ flex: 1 }}>
              {t('expensesIn', { month: monthLabel(month, lang) })}
            </Text>
            <View style={{ flexDirection: layout.row, gap: spacing.lg }}>
              {monthStep(-1, t('calendarPrev'), layout.isRTL ? 'chevron-right' : 'chevron-left')}
              {monthStep(1, t('calendarNext'), layout.isRTL ? 'chevron-left' : 'chevron-right')}
            </View>
          </View>
          <CountUp
            value={spent}
            format={(value) => money(value, undefined, { decimals: 0 })}
            textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 30, color: colors.ink, textAlign: layout.textAlign }}
          />
          {budgetTotal > 0 ? (
            <Progress value={spent / budgetTotal} color={spent > budgetTotal ? colors.danger : colors.primary} />
          ) : null}
          <View style={{ flexDirection: layout.row, justifyContent: 'space-between', gap: spacing.sm }}>
            {budgetTotal > 0 ? (
              <Text size={13} color={spent > budgetTotal ? colors.danger : colors.muted}>
                {spent > budgetTotal
                  ? t('overBy', { amount: money(spent - budgetTotal, undefined, { decimals: 0 }) })
                  : `${t('remaining')} ${money(budgetTotal - spent, undefined, { decimals: 0 })}`}
              </Text>
            ) : (
              <Pressable onPress={() => nav.go('budgets')} accessibilityRole="button" hitSlop={10}>
                <Text size={13} weight="semibold" color={colors.primary}>{t('addBudget')}</Text>
              </Pressable>
            )}
            <Text size={13} color={colors.positive}>{t('income')} {money(income, undefined, { decimals: 0 })}</Text>
          </View>
        </Card>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xxl }}>
        <View style={[styles.sectionRow, { flexDirection: layout.row }]}>
          <Text weight="semibold" size={16}>
            {t('recent')}
          </Text>
          <Pressable onPress={() => nav.go('transactions')} hitSlop={6}>
            <Text size={13} weight="medium" color={colors.primary}>
              {t('seeAll')}
            </Text>
          </Pressable>
        </View>
        <Card padded={false} style={{ overflow: 'hidden' }}>
          {monthTxns.length === 0 ? (
            <EmptyState icon="receipt-text-outline" title={t('recentEmpty')} />
          ) : (
            monthTxns.map((txn, index) => (
              <FadeIn key={txn.id} delay={index * 25}>
                <Pressable onPress={() => nav.go('edit-txn', txn.id)} style={[styles.txnRow, { flexDirection: layout.row }]}>
                  <CategoryBadge
                    icon={categoryIcon(txn.category) as never}
                    color={categoryColor(txn.category)}
                    tint={categoryTint(txn.category)}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text weight="semibold" size={14} align={layout.textAlign} numberOfLines={1}>
                      {txn.merchant || txn.note || t(`cat.${txn.category}` as 'cat.food')}
                    </Text>
                    <Text size={11} color={colors.muted} align={layout.textAlign}>
                      {txn.kind === 'withdrawal' ? t('withdrawal') : t(`cat.${txn.category}` as 'cat.food')} ·{' '}
                      {dayLabel(txn.date, lang)}{txn.pot ? ` · ${t('txnOtherPot')}: ${txn.pot}` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: layout.isRTL ? 'flex-start' : 'flex-end', gap: 2 }}>
                    <Text
                      weight="semibold"
                      size={14}
                      color={txn.kind === 'income' ? colors.positive : txn.kind === 'withdrawal' ? colors.inkSoft : colors.ink}
                    >
                      {txn.kind === 'income' ? '+' : '−'}
                      {money(txn.amount, txn.currency, { bare: true })}
                    </Text>
                    {txn.currency !== state.settings.currency ? (
                      <Text size={11} color={colors.muted}>
                        {txn.currency}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
                {index < monthTxns.length - 1 ? <View style={styles.divider} /> : null}
              </FadeIn>
            ))
          )}
        </Card>
      </View>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  topBar: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  hero: {
    marginHorizontal: spacing.lg,
    padding: spacing.xl,
    gap: spacing.lg,
    borderRadius: 28,
    backgroundColor: colors.brand,
  },
  scan: { width: 56, height: 50, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' },
  amountRow: { alignItems: 'flex-end', gap: 6, marginTop: 2 },
  sectionRow: { alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  txnRow: { alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
}));
