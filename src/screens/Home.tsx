import React, { useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, family, spacing, themedStyles } from '../theme';
import { Avatar, Card, CategoryBadge, EmptyState, Progress, Screen, Text, useLayout, type IconName } from '../components/ui';
import { ChangeFloat, CountUp, FadeIn, Glow, PopIn, PressScale } from '../components/motion';
import { Rosette } from '../components/Rosette';
import { TxnRow } from '../components/TxnRow';
import { ThemeToggle } from '../components/ThemeSwitch';
import { useStore } from '../store';
import { daysAgo, daysBetween, lastMonths, monthKey, monthLabel, monthName, monthRange } from '../lib/dates';
import { budgetUsage, dailyAllowance, frequentCategories, incomeTotal, monthBudgetTotal, monthProjection, netWorth, spendTotal } from '../lib/selectors';
import { currencyToken } from '../lib/money';
import { categoryIcon, categoryColor } from '../lib/categories';
import { backupDue, SNOOZE } from '../lib/backupReminder';
import { useBackup } from '../lib/useBackup';
import { Nudge } from '../components/Nudge';
import type { Nav } from '../nav';

export function Home({ nav }: { nav: Nav }) {
  const { state, t, lang, money, num, actions } = useStore();
  const layout = useLayout();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [month, setMonth] = useState(monthKey(new Date()));

  const months = useMemo(() => lastMonths(7), []);
  const range = useMemo(() => monthRange(month), [month]);
  const spent = spendTotal(state, range);
  const income = incomeTotal(state, range);
  const budgetTotal = monthBudgetTotal(state);
  const usage = budgetUsage(state, month);
  const allowance = dailyAllowance(state);
  const overAlerts = usage.filter((u) => u.ratio >= (u.budget.alertAt ?? 80) / 100);
  const moneyOnHand = netWorth(state);
  const projection = monthProjection(state);

  const backup = useBackup();
  // The month that just ended, offered during the first week of the new one.
  const lastMonth = lastMonths(2)[1];
  const recapReady = new Date().getDate() <= 7 && state.settings.recapSeen !== lastMonth && spendTotal(state, monthRange(lastMonth)) > 0;

  const latest = [...state.txns]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.createdAt - a.createdAt))
    .slice(0, 5);

  const balance = (value: number) => `${moneyOnHand < 0 ? '−' : ''}${num(value, 0)}`;
  // As big as the width allows: a digit in this face is about 0.68 of its size.
  const { width, fontScale } = useWindowDimensions();
  const balanceSize = Math.min(76, Math.floor((Math.min(width, 680) - 100) / (balance(Math.abs(moneyOnHand)).length * 0.66 * Math.max(1, fontScale))));

  // The currency always sits left of its number, so only the side they rest on changes.
  const amountSide = { flexDirection: 'row', justifyContent: layout.isRTL ? 'flex-end' : 'flex-start' } as const;

  // `months` runs from the newest back, so a step forward in time is a step down the list.
  const monthStep = (step: 1 | -1, label: string, icon: IconName) => {
    const target = months[months.indexOf(month) - step];
    return (
      <Pressable onPress={() => target && setMonth(target)} disabled={!target} hitSlop={12} accessibilityRole="button" accessibilityLabel={label}>
        <Icon name={icon} size={24} color={target ? colors.primary : colors.borderStrong} />
      </Pressable>
    );
  };

  return (
    <Screen padded={false} bleed scrollY={scrollY}>
      <View style={styles.hero}>
        <Rosette id="home" scrollY={scrollY} size={420} style={[{ top: -96 }, layout.isRTL ? { left: -170 } : { right: -170 }]} />
        <View style={[styles.topBar, { flexDirection: layout.row }]}>
          <Avatar uri={state.settings.avatar} name={state.settings.name} size={46} />
          <Text weight="semibold" size={18} color={colors.onBrand} align={layout.textAlign} style={{ flex: 1 }} numberOfLines={1}>
            {state.settings.name.trim() ? t('greeting', { name: state.settings.name }) : t('greetingNoName')}
          </Text>
          <ThemeToggle onPress={nav.setTheme} />
        </View>

        {/* The money he has right now: the sum of the accounts, which already follows
            every transaction and leaves pots out. */}
        <Pressable onPress={() => nav.go('accounts')} accessibilityRole="button">
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
            <Text size={16} weight="medium" color={colors.onBrandMuted} align={layout.textAlign}>
              {t('moneyHave')}
            </Text>
            <ChangeFloat
              id={`balance-${state.settings.currency}`}
              value={moneyOnHand}
              format={(change) => `${change < 0 ? '−' : '+'}${num(Math.abs(change), 0)}`}
              style={styles.change}
              textStyle={{ fontFamily: family('bold'), fontSize: 16, color: colors.brand }}
            />
          </View>
          <View style={[styles.amountRow, amountSide]}>
            <Text weight="semibold" size={18} color={colors.onBrandMuted}>
              {currencyToken(state.settings.currency, lang)}
            </Text>
            <CountUp
              intro={`balance-${state.settings.currency}`}
              value={Math.abs(moneyOnHand)}
              format={balance}
              textStyle={{ fontFamily: family('bold'), fontSize: balanceSize, lineHeight: Math.round(balanceSize * 1.25), letterSpacing: -balanceSize * 0.03, color: moneyOnHand < 0 ? colors.onBrandDanger : colors.onBrand }}
            />
          </View>
          {moneyOnHand < 0 ? (
            <Text size={12} color={colors.onBrandDanger} align={layout.textAlign}>
              {t('balanceNegative')}
            </Text>
          ) : null}
        </Pressable>

        {/* The one number to act on: the budgets that are left, shared over the days left. */}
        {allowance ? (
          <Pressable onPress={() => nav.go('budgets')} accessibilityRole="button" style={[styles.today, { flexDirection: layout.row }]}>
            <Icon name={allowance.over ? 'alert-outline' : 'calendar-today'} size={21} color={allowance.over ? colors.onBrandDanger : colors.onBrand} />
            <Text size={15} color={allowance.over ? colors.onBrandDanger : colors.onBrand} align={layout.textAlign} style={{ flex: 1 }}>
              {t(allowance.over ? 'spendTodayOver' : 'spendToday')}
            </Text>
            <CountUp
              intro={`today-${state.settings.currency}`}
              value={allowance.over || allowance.amount}
              format={(value) => money(value, undefined, { decimals: 0 })}
              textStyle={{ fontFamily: family('bold'), fontSize: 18, color: allowance.over ? colors.onBrandDanger : colors.onBrand }}
            />
          </Pressable>
        ) : null}
      </View>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl, gap: spacing.md }}>
        <Text weight="bold" size={18} align={layout.textAlign}>{t('quickAdd')}</Text>
        <View style={{ flexDirection: layout.row }}>
          {frequentCategories(state, 4).map((id, index) => (
            <PressScale key={id} onPress={() => nav.go('add', id)} style={styles.quick}>
              <PopIn delay={80 + index * 60}><CategoryBadge icon={categoryIcon(id)} color={categoryColor(id)} size={56} /></PopIn>
              <Text size={12} weight="medium" align="center" numberOfLines={2}>{t(`cat.${id}` as 'cat.food')}</Text>
            </PressScale>
          ))}
          <PressScale onPress={() => nav.go('add')} style={styles.quick}>
            <PopIn delay={320} style={styles.more}><Icon name="dots-horizontal" weight="bold" size={28} color={colors.ink} /></PopIn>
            <Text size={12} weight="medium" align="center">{t('moreCategories')}</Text>
          </PressScale>
        </View>
      </View>

      {overAlerts.length ? (
        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Card style={{ backgroundColor: colors.warnSoft, borderColor: colors.warnSoft }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
              <Icon name="alert-outline" size={20} color={colors.warn} />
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
              <Pressable onPress={() => nav.go('budgets')} hitSlop={14} accessibilityRole="button" accessibilityLabel={t('tabBudgets')}>
                <Icon name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={colors.warn} />
              </Pressable>
            </View>
          </Card>
        </View>
      ) : null}

      {backupDue(state) ? (
        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Nudge
            icon="download-outline"
            title={t('backupDueTitle')}
            body={state.settings.lastBackup === undefined ? t('backupNever') : t('backupLast', { when: daysAgo(daysBetween(new Date(state.settings.lastBackup), new Date()), lang) })}
            action={t('backupNow')}
            onAction={() => void backup().catch(() => actions.showToast({ tone: 'warn', title: t('backupFailed') }))}
            onDismiss={() => actions.updateSettings({ backupSnooze: Date.now() + SNOOZE })}
          />
        </View>
      ) : recapReady ? (
        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Nudge
            icon="chart-donut"
            title={t('recapReady', { month: monthName(lastMonth, lang) })}
            body={t('recapReadyBody')}
            action={t('recapSee')}
            onAction={() => {
              actions.updateSettings({ recapSeen: lastMonth });
              nav.go('recap', lastMonth);
            }}
            onDismiss={() => actions.updateSettings({ recapSeen: lastMonth })}
          />
        </View>
      ) : null}

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xxl }}>
        <View style={[styles.sectionRow, { flexDirection: layout.row }]}>
          <Text weight="bold" size={20}>
            {t('recent')}
          </Text>
          <Pressable onPress={() => nav.go('transactions')} hitSlop={6}>
            <Text size={14} weight="semibold" color={colors.primary}>
              {t('seeAll')}
            </Text>
          </Pressable>
        </View>
        <Card padded={false} style={{ paddingVertical: spacing.sm }}>
          {latest.length === 0 ? (
            <EmptyState icon="receipt-text-outline" title={t('recentEmpty')} />
          ) : (
            latest.map((txn, index) => (
              <FadeIn key={txn.id} delay={index * 45} offset={18}>
                {/* The one just saved lights up, so the eye finds where it landed. */}
                {Date.now() - txn.createdAt < 3000 ? (
                  <Glow color={colors.onBrandSoft}><TxnRow txn={txn} onPress={() => nav.go('edit-txn', txn.id)} /></Glow>
                ) : (
                  <TxnRow txn={txn} onPress={() => nav.go('edit-txn', txn.id)} />
                )}
              </FadeIn>
            ))
          )}
        </Card>
      </View>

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
            textStyle={{ fontFamily: family('bold'), fontSize: 34, lineHeight: 48, color: colors.ink, textAlign: layout.textAlign }}
          />
          {budgetTotal > 0 ? (
            <Progress height={14} value={spent / budgetTotal} color={spent > budgetTotal ? colors.danger : colors.primary} />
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
          <View style={{ height: 1, backgroundColor: colors.border }} />
          {/* What the month ends with, clearly not the balance: it subtracts the bills
              still to come out. The bills themselves are listed one tap away. */}
          <Pressable onPress={() => nav.go('recurring')} accessibilityRole="button" style={{ gap: 2 }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
              <Text size={13} color={colors.muted} align={layout.textAlign} style={{ flex: 1 }}>
                {t('projectedLeft')}
              </Text>
              <Text weight="semibold" size={15} color={projection.projected < 0 ? colors.danger : colors.ink}>
                {money(projection.projected, undefined, { decimals: 0 })}
              </Text>
            </View>
            {projection.uncounted.length ? (
              <Text size={12} color={colors.danger} align={layout.textAlign}>
                {t('projectedUncounted', { list: projection.uncounted.map((rule) => rule.title).join(layout.isRTL ? '، ' : ', ') })}
              </Text>
            ) : null}
          </Pressable>
        </Card>
      </View>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  topBar: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.md },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    backgroundColor: colors.brand,
    overflow: 'hidden',
  },
  change: { paddingHorizontal: spacing.md, paddingVertical: 3, borderRadius: 14, backgroundColor: colors.onBrand },
  today: { alignItems: 'center', gap: spacing.sm, minHeight: 54, paddingHorizontal: spacing.lg, borderRadius: 20, backgroundColor: colors.onBrandSoft },
  quick: { flex: 1, alignItems: 'center', gap: 6 },
  more: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  amountRow: { alignItems: 'baseline', gap: 8 },
  sectionRow: { alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
}));
