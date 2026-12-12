import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Avatar, Button, Card, CategoryBadge, Chip, EmptyState, IconButton, Progress, Screen, Text, useLayout } from '../components/ui';
import { CountUp, FadeIn } from '../components/motion';
import { useStore } from '../store';
import { monthKey, monthLabel, monthShort, dayLabel, monthRange, lastMonths, shortDate } from '../lib/dates';
import { budgetUsage, dailyMoney, incomeTotal, monthBudgetTotal, spendTotal } from '../lib/selectors';
import { CURRENCIES } from '../lib/money';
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
  const daily = dailyMoney(state);
  const overAlerts = usage.filter((u) => u.ratio >= (u.budget.alertAt ?? 80) / 100);

  const monthTxns = state.txns
    .filter((txn) => txn.date.startsWith(month))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    .slice(0, 6);

  const currencyMeta = CURRENCIES[state.settings.currency];
  const countryMeta = CURRENCIES[state.settings.currency];

  return (
    <Screen padded={false}>
      <View style={[styles.topBar, { flexDirection: layout.row }]}>
        <Avatar uri={state.settings.avatar} name={state.settings.name} size={44} />
        <View style={{ flex: 1 }}>
          <Text size={13} color={colors.muted} align={layout.textAlign}>
            {t('appName')} · {t('appTag')}
          </Text>
          <Text weight="bold" size={22} align={layout.textAlign}>
            {state.settings.name.trim() ? t('greeting', { name: state.settings.name }) : t('greetingNoName')}
          </Text>
        </View>
        <IconButton icon="cog-outline" onPress={() => nav.go('settings')} />
      </View>

      <View style={[styles.chips, { flexDirection: layout.row }]}>
        <Chip label={currencyMeta.code} icon="wallet-outline" onPress={() => nav.go('accounts')} />
        <Chip label={t('plan')} icon="star-four-points-outline" />
        <Chip label={t('householdChip')} icon="home-outline" onPress={() => nav.go('household')} />
      </View>

      <View style={{ paddingHorizontal: spacing.lg, flexDirection: layout.row, gap: spacing.sm, marginBottom: spacing.md }}>
        <Button label={t('addExpense')} icon="plus" onPress={() => nav.go('add')} style={{ flex: 1 }} />
        <Button
          label={t('voiceEntry')}
          icon="microphone-outline"
          variant="soft"
          onPress={() => nav.go('voice')}
          style={{ flex: 1 }}
        />
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        <Card style={{ paddingVertical: spacing.xl }}>
          <Text size={13} color={colors.muted} align={layout.textAlign}>
            {t('expensesIn', { month: monthLabel(month, lang) })}
          </Text>
          <View style={[styles.amountRow, { flexDirection: 'row' }]}>
            <Text weight="bold" size={13} color={colors.inkSoft} style={{ marginBottom: 6 }}>
              {lang === 'ar' ? currencyMeta.symbol : currencyMeta.code}
            </Text>
            <CountUp
              value={spent}
              format={(value) => num(value, 0)}
              textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 38, letterSpacing: -1, color: colors.ink }}
            />
          </View>
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.sm }}>
            <Text size={12} color={colors.positive}>{t('income')} · {money(income)}</Text>
            <Text size={12} color={colors.inkSoft}>{t('txnNet')} · {money(income - spent)}</Text>
          </View>
          {budgetTotal > 0 ? (
            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              <Progress value={spent / budgetTotal} color={spent > budgetTotal ? colors.danger : colors.primary} />
              <View style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
                <Text size={12} color={colors.muted}>
                  {t('thisMonthBudget')}
                </Text>
                <Text size={12} weight="medium" color={colors.inkSoft}>
                  {`${money(spent, undefined, { bare: true })} / ${money(budgetTotal, undefined, { bare: true })}`}
                </Text>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => nav.go('budgets')} style={{ marginTop: spacing.sm }}>
              <Text size={12} color={colors.primary} weight="medium" align={layout.textAlign}>
                {t('noBudget')} · {t('addBudget')}
              </Text>
            </Pressable>
          )}
        </Card>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.md }}>
        <Card style={{ gap: spacing.md }}>
          <View style={[styles.dailyHeader, { flexDirection: layout.row }]}>
            <Text weight="semibold" size={14}>
              {t('todayTitle')}
            </Text>
            <Text size={11} color={colors.faint}>
              {shortDate(daily.today)}
            </Text>
          </View>
          <View style={{ flexDirection: layout.row, gap: spacing.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text size={11} color={colors.muted} align={layout.textAlign}>
                {t('todaySpend')}
              </Text>
              <CountUp
                value={daily.spend}
                format={(value) => money(value)}
                textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 19, color: colors.ink, textAlign: layout.textAlign }}
              />
            </View>
            <View style={styles.dailyDivider} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text size={11} color={colors.muted} align={layout.textAlign}>
                {t('todayWithdrawals')}
              </Text>
              <CountUp
                value={daily.withdrawals}
                format={(value) => money(value)}
                textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 19, color: colors.inkSoft, textAlign: layout.textAlign }}
              />
            </View>
          </View>
          <View style={{ gap: 6 }}>
            <View style={[styles.dailyBars, { flexDirection: layout.row }]}>
              {daily.series.map((day) => {
                const max = Math.max(...daily.series.map((entry) => entry.spend), 1);
                const height = day.spend > 0 ? Math.max(5, Math.round((day.spend / max) * 30)) : 0;
                return (
                  <View
                    key={day.date}
                    style={[
                      styles.dailyTrack,
                      day.today && { borderColor: colors.primary, backgroundColor: colors.primaryFaint },
                    ]}
                  >
                    <View
                      style={[
                        styles.dailyBar,
                        {
                          height,
                          backgroundColor: day.today ? colors.primary : day.spend > 0 ? colors.primarySoft : 'transparent',
                        },
                      ]}
                    />
                  </View>
                );
              })}
            </View>
            <View style={[styles.dailyLabels, { flexDirection: layout.row }]}>
              {daily.series.map((day) => (
                <View key={day.date} style={styles.dailyLabelSlot}>
                  <Text size={9} weight={day.today ? 'bold' : 'regular'} color={day.today ? colors.primary : colors.faint}>
                    {day.today ? t('todayTitle') : day.date.slice(8)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <View style={[styles.dailyFoot, { flexDirection: layout.row }]}>
            <Text size={11} color={colors.muted}>
              {t('dailyAverage', { days: daily.daysElapsed })}
            </Text>
            <Text size={11} weight="semibold" color={colors.inkSoft}>
              {money(daily.perDay)}
            </Text>
          </View>
        </Card>
      </View>

      <View style={{ marginTop: spacing.lg }}>
        <View style={[styles.sectionRow, { flexDirection: layout.row }]}>
          <MaterialCommunityIcons name="calendar-month-outline" size={16} color={colors.muted} />
          <Text size={13} weight="medium" color={colors.muted}>
            {t('monthSelect')}
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.monthScroll}>
          {months.map((key) => {
            const active = key === month;
            const short = monthShort(key, lang);
            return (
              <Pressable
                key={key}
                onPress={() => setMonth(key)}
                style={[styles.monthPill, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
              >
                <Text size={12} weight="semibold" color={active ? colors.white : colors.inkSoft}>
                  {short.month}
                </Text>
                <Text size={10} color={active ? colors.primarySoft : colors.faint}>
                  {short.year}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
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

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg, gap: spacing.sm }}>
        <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
          <Chip label={t('scanReceipt')} icon="camera-outline" onPress={() => nav.go('receipt')} />
          <Chip label={t('quickAsk')} icon="message-text-outline" onPress={() => nav.go('ask')} />
          <Chip label={t('captureTitle')} icon="message-processing-outline" onPress={() => nav.go('capture')} />
        </View>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
        <View style={[styles.sectionRow, { flexDirection: layout.row, justifyContent: 'space-between' }]}>
          <Text weight="semibold" size={16}>
            {t('recent')}
          </Text>
          <Pressable onPress={() => nav.go('reports')} hitSlop={6}>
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
                    <Text size={10} color={colors.faint}>
                      {txn.currency}
                    </Text>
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
    paddingBottom: spacing.sm,
  },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  amountRow: { alignItems: 'flex-end', gap: 6, marginTop: 2 },
  sectionRow: { alignItems: 'center', gap: 6, paddingHorizontal: spacing.lg, marginBottom: spacing.sm },
  monthScroll: { paddingHorizontal: spacing.lg, gap: spacing.sm },
  monthPill: {
    width: 62,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 1,
  },
  dailyHeader: { alignItems: 'center', justifyContent: 'space-between' },
  dailyDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  dailyBars: { alignItems: 'flex-end', gap: 5 },
  dailyTrack: {
    flex: 1,
    height: 38,
    borderRadius: 6,
    backgroundColor: colors.cardMuted,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    justifyContent: 'flex-end',
    padding: 3,
    overflow: 'hidden',
  },
  dailyBar: { width: '100%', borderRadius: 4, minHeight: 3 },
  dailyLabels: { gap: 5 },
  dailyLabelSlot: { flex: 1, alignItems: 'center' },
  dailyFoot: { alignItems: 'center', justifyContent: 'space-between' },
  txnRow: { alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
}));
