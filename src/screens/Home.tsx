import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Avatar, Button, Card, CategoryBadge, Chip, EmptyState, IconButton, Progress, Screen, Text, useLayout } from '../components/ui';
import { CountUp, FadeIn } from '../components/motion';
import { useStore } from '../store';
import { monthKey, monthLabel, monthShort, dayLabel, monthRange, lastMonths, shortDate } from '../lib/dates';
import { budgetUsage, dailyMoney, incomeTotal, monthBudgetTotal, monthProjection, netWorth, spendTotal, upcomingBills } from '../lib/selectors';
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
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const focusDay = daily.series.find((day) => day.date === selectedDay) ?? daily.series[daily.series.length - 1];
  const peakDaily = Math.max(1, ...daily.series.map((day) => day.spend));
  const overAlerts = usage.filter((u) => u.ratio >= (u.budget.alertAt ?? 80) / 100);
  const moneyOnHand = netWorth(state);
  const projection = monthProjection(state);
  const bills = upcomingBills(state, 3);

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

      <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md }}>
        {/* The money he has right now: the sum of the accounts, which already follows
            every transaction and leaves pots out. */}
        <Pressable onPress={() => nav.go('accounts')} accessibilityRole="button">
          <Card style={{ paddingVertical: spacing.xl, backgroundColor: moneyOnHand < 0 ? colors.dangerSoft : colors.primaryFaint, borderColor: moneyOnHand < 0 ? colors.dangerSoft : colors.primaryFaint }}>
            <Text size={13} color={colors.muted} align={layout.textAlign}>
              {t('moneyHave')}
            </Text>
            <View style={[styles.amountRow, { flexDirection: 'row' }]}>
              <Text weight="bold" size={13} color={colors.inkSoft} style={{ marginBottom: 8 }}>
                {lang === 'ar' ? currencyMeta.symbol : currencyMeta.code}
              </Text>
              <CountUp
                value={Math.abs(moneyOnHand)}
                format={(value) => `${moneyOnHand < 0 ? '−' : ''}${num(value, 0)}`}
                textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 44, letterSpacing: -1.2, color: moneyOnHand < 0 ? colors.danger : colors.ink }}
              />
            </View>
            <Text size={12} color={colors.muted} align={layout.textAlign}>
              {t('moneyHaveHint')}
            </Text>
            {moneyOnHand < 0 ? (
              <Text size={12} color={colors.danger} align={layout.textAlign} style={{ marginTop: spacing.sm }}>
                {t('balanceNegative')}
              </Text>
            ) : null}
          </Card>
        </Pressable>

        {/* What the month ends with, clearly not the balance: it subtracts the bills
            that are still to come out and names them, and never guesses an amount. */}
        <Card style={{ paddingVertical: spacing.lg, gap: spacing.xs }}>
          <Text size={13} color={colors.muted} align={layout.textAlign}>
            {t('projectedLeft')}
          </Text>
          <View style={[styles.amountRow, { flexDirection: 'row' }]}>
            <Text weight="bold" size={12} color={colors.inkSoft} style={{ marginBottom: 5 }}>
              {lang === 'ar' ? currencyMeta.symbol : currencyMeta.code}
            </Text>
            <Text weight="bold" size={26} color={projection.projected < 0 ? colors.danger : colors.ink} style={{ letterSpacing: -0.6 }}>
              {`${projection.projected < 0 ? '−' : ''}${num(Math.abs(projection.projected), 0)}`}
            </Text>
          </View>
          <Text size={11} color={colors.faint} align={layout.textAlign}>
            {t('projectedHint')}
          </Text>
          {projection.counted.length ? (
            <Text size={11} color={colors.muted} align={layout.textAlign}>
              {t('projectedCounted', { list: projection.counted.map((bill) => `${bill.rule.title} ${money(bill.amount, undefined, { bare: true })}`).join(' · ') })}
            </Text>
          ) : null}
          {projection.uncounted.length ? (
            <Text size={11} color={colors.warn} align={layout.textAlign}>
              {t('projectedUncounted', { list: projection.uncounted.map((rule) => rule.title).join(' · ') })}
            </Text>
          ) : null}
        </Card>

        <Card style={{ paddingVertical: spacing.lg, gap: spacing.sm }}>
          <Text size={13} color={colors.muted} align={layout.textAlign}>
            {t('upcomingBills')}
          </Text>
          {bills.length ? (
            bills.map((bill) => (
              <Pressable
                key={bill.rule.id}
                onPress={() => nav.go('recurring')}
                accessibilityRole="button"
                style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}
              >
                <MaterialCommunityIcons name="calendar-clock" size={16} color={colors.primary} />
                <Text size={13} weight="medium" style={{ flex: 1 }} align={layout.textAlign}>
                  {bill.rule.title}
                </Text>
                <Text size={11} color={bill.daysAway <= 2 ? colors.warn : colors.muted}>
                  {bill.daysAway <= 0 ? t('dueToday') : bill.daysAway === 1 ? t('dueTomorrow') : t('dueInDays', { count: bill.daysAway })}
                </Text>
                <Text size={13} weight="semibold">
                  {money(bill.amount, undefined, { decimals: 0 })}
                </Text>
              </Pressable>
            ))
          ) : (
            <Text size={12} color={colors.faint} align={layout.textAlign}>
              {t('noUpcomingBills')}
            </Text>
          )}
        </Card>

        <Card style={{ paddingVertical: spacing.lg }}>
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
              textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 28, letterSpacing: -0.8, color: colors.ink }}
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
            <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
              <Text size={12} color={colors.muted} align={layout.textAlign}>{t('noBudget')}</Text>
              <Button label={t('addBudget')} icon="plus" variant="soft" onPress={() => nav.go('budgets')} />
            </View>
          )}
        </Card>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.md }}>
        <Card style={styles.dailyCard}>
          <View style={[styles.dailyHeader, { flexDirection: layout.row }]}>
            <View style={[styles.dailyKicker, { flexDirection: layout.row }]}>
              <MaterialCommunityIcons name="chart-timeline-variant" size={16} color={colors.primary} />
              <Text size={12} weight="semibold" color={colors.primary}>{t('dailySeven')}</Text>
            </View>
            <Text size={11} color={colors.muted}>{shortDate(focusDay.date)}</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text size={12} color={colors.muted} align={layout.textAlign}>
              {focusDay.today ? t('todaySpend') : t('dailySelectedSpend', { day: dayLabel(focusDay.date, lang) })}
            </Text>
            <CountUp value={focusDay.spend} format={(value) => money(value)}
              textStyle={{ fontFamily: layout.isRTL ? 'Cairo_700Bold' : 'Inter_700Bold', fontSize: 30, color: colors.ink, textAlign: layout.textAlign }} />
          </View>
          <View style={[styles.dailyBars, { flexDirection: layout.row }]}>
            {daily.series.map((day) => {
              const focused = focusDay.date === day.date;
              const barColor = day.today || focused ? colors.primary : colors.inkSoft;
              return (
                <Pressable key={day.date} accessibilityRole="button" accessibilityState={{ selected: focused }}
                  accessibilityLabel={`${dayLabel(day.date, lang)}: ${money(day.spend)}`} onPress={() => setSelectedDay(day.date)}
                  style={styles.dailySlot}>
                  <View style={styles.dailyPlot}>
                    <View style={styles.dailyBaseline} />
                    {day.spend > 0 ? (
                      <View style={[styles.dailyBar, { height: Math.max(4, Math.round(50 * day.spend / peakDaily)), backgroundColor: barColor }]} />
                    ) : (
                      <View style={[styles.dailyDot, { backgroundColor: day.today || focused ? colors.primary : colors.muted }]} />
                    )}
                  </View>
                  <Text align="center" size={9} weight={focused ? 'bold' : 'medium'} color={day.today || focused ? colors.primary : colors.muted}>
                    {day.today ? t('todayTitle') : day.date.slice(8)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View style={[styles.dailyFoot, { flexDirection: layout.row }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size={11} color={colors.muted} align={layout.textAlign}>{t('todayWithdrawals')}</Text>
              <Text size={12} weight="medium" color={colors.inkSoft} align={layout.textAlign}>{money(daily.withdrawals)}</Text>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text size={11} color={colors.muted} align={layout.textAlign}>{t('dailyAverage', { days: daily.daysElapsed })}</Text>
              <Text size={12} weight="medium" color={colors.inkSoft} align={layout.textAlign}>{money(daily.perDay)}</Text>
            </View>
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
  dailyCard: { gap: spacing.md },
  dailyKicker: { alignItems: 'center', gap: 6 },
  dailyBars: { gap: 2 },
  dailySlot: { flex: 1, minWidth: 0, alignItems: 'stretch', gap: 5 },
  dailyPlot: { height: 54, justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 2 },
  dailyBaseline: { position: 'absolute', height: StyleSheet.hairlineWidth, left: 0, right: 0, bottom: 3, backgroundColor: colors.borderStrong },
  dailyBar: { width: '52%', maxWidth: 24, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  dailyDot: { width: 5, height: 5, borderRadius: 3 },
  dailyFoot: { gap: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  txnRow: { alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
}));
