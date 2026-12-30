import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, spacing, themedStyles } from '../theme';
import { Button, Card, CategoryBadge, EmptyState, Header, IconButton, Screen, Segmented, Text, useLayout, type IconName } from '../components/ui';
import { Bars, ShareStrip } from '../components/charts';
import { useStore } from '../store';
import { dayMonth, isoDate, monthKey, monthLabel, monthRange, sameDays, weekRange, weekdayShort, type Range } from '../lib/dates';
import { resetKept, useKept } from '../lib/kept';
import { byCategory, dailyMoney, dailySeries, spendTotal, topPlaces } from '../lib/selectors';
import { categoryColor, categoryIcon } from '../lib/categories';
import type { Nav } from '../nav';

export function Reports({ nav }: { nav: Nav }) {
  const { state, t, lang, money, num } = useStore();
  const layout = useLayout();
  // Kept, so coming back from a list of entries lands on the same period.
  const [{ period, back }, show] = useKept<{ period: 'week' | 'month'; back: number }>('reports', { period: 'month', back: 0 });

  const { range, previous, label } = useMemo(() => {
    const now = new Date();
    const at = (steps: number): Range => period === 'week'
      ? weekRange(new Date(now.getFullYear(), now.getMonth(), now.getDate() - steps * 7))
      : monthRange(monthKey(new Date(now.getFullYear(), now.getMonth() - steps, 1)));
    const chosen = at(back);
    return {
      range: chosen,
      previous: at(back + 1),
      label: period === 'month' ? monthLabel(monthKey(chosen.start), lang) : `${dayMonth(isoDate(chosen.start), lang)} – ${dayMonth(isoDate(chosen.end), lang)}`,
    };
  }, [period, back, lang]);

  const total = spendTotal(state, range);
  // Five days of this month say nothing next to all of the last one.
  const fair = sameDays(range, previous);
  const prevTotal = spendTotal(state, fair.previous);
  const change = spendTotal(state, fair.range) - prevTotal;
  const running = fair.range !== range;
  const slices = byCategory(state, range);
  const places = topPlaces(state, range, 3);
  const series = dailySeries(state, range);

  const chartData = useMemo(() => {
    if (period === 'week') {
      return series.map((point) => ({ label: weekdayShort(point.date, lang), value: point.amount }));
    }
    const buckets = [0, 0, 0, 0, 0];
    series.forEach((point, index) => {
      const bucket = Math.min(4, Math.floor(index / 7));
      buckets[bucket] += point.amount;
    });
    // February has four weeks and nothing after them.
    return buckets.slice(0, Math.ceil(series.length / 7)).map((value, index) => ({ label: `${index * 7 + 1}–${Math.min(series.length, index * 7 + 7)}`, value }));
  }, [period, series, lang]);

  const withdrawn = dailyMoney(state).withdrawals;
  const pct = prevTotal > 0 ? Math.round((Math.abs(change) / prevTotal) * 100) : 0;
  // The four biggest by name; the rest folds into "other" so the strip always adds up.
  const named = slices.filter((slice) => slice.category !== 'other').slice(0, 4);
  const rest = total - named.reduce((sum, slice) => sum + slice.amount, 0);
  const shares = [...named.map(({ category, amount }) => ({ category, amount })), ...(rest > 0.5 ? [{ category: 'other' as const, amount: rest }] : [])];
  // Over the days lived, the quiet ones too, or an average day looks dearer than it is.
  const avg = total / (running ? dailySeries(state, fair.range).length : series.length);

  const entries = (filter: { category?: string; text?: string }) => {
    resetKept('ledger', { text: '', category: '', account: '', kind: 'expense', pot: 'personal', from: isoDate(range.start), to: isoDate(range.end), ...filter });
    nav.go('transactions', 'filtered');
  };
  const step = (by: 1 | -1, name: string, icon: IconName) => (
    <IconButton
      icon={icon}
      size={22}
      accessibilityLabel={name}
      color={by < 0 && back === 0 ? colors.borderStrong : colors.primary}
      onPress={by < 0 && back === 0 ? undefined : () => show({ period, back: back + by })}
    />
  );

  return (
    <Screen keep="reports-y">
      <Header
        title={t('reportsTitle')}
        large
        right={<IconButton icon="calendar-month-outline" accessibilityLabel={t('calendarTitle')} onPress={() => nav.go('calendar')} />}
      />

      <Segmented
        options={[
          { value: 'week', label: t('week') },
          { value: 'month', label: t('month') },
        ]}
        value={period}
        onChange={(next) => show({ period: next, back: 0 })}
      />

      <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm, marginTop: spacing.lg }}>
        {step(1, t('periodPrev'), layout.isRTL ? 'chevron-right' : 'chevron-left')}
        <Text weight="semibold" size={16} align="center" numberOfLines={1} style={{ flex: 1 }}>{label}</Text>
        {step(-1, t('periodNext'), layout.isRTL ? 'chevron-left' : 'chevron-right')}
      </View>

      {slices.length === 0 ? (
        <EmptyState icon="chart-donut" title={t('noData')} />
      ) : (
        <>
          <View style={{ marginTop: spacing.lg, gap: spacing.xs }}>
            <Text size={14} color={colors.muted} align={layout.textAlign}>{t('spentTotal')}</Text>
            <Text weight="bold" size={44} align={layout.textAlign} numberOfLines={1} adjustsFontSizeToFit>
              {money(total, undefined, { decimals: 0 })}
            </Text>
            {prevTotal > 0 ? (
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6 }}>
                {pct ? <Icon name={change > 0 ? 'trending-up' : 'trending-down'} size={18} color={change > 0 ? colors.danger : colors.positive} /> : null}
                <Text size={13} color={!pct ? colors.muted : change > 0 ? colors.danger : colors.positive} weight="medium" align={layout.textAlign} style={{ flex: 1 }}>
                  {t(!pct ? 'recapSame' : change > 0 ? 'recapMore' : 'recapLess', { amount: `${num(pct, 0)}%` })} {t(running ? 'sameDaysBefore' : 'periodBefore')}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={{ marginTop: spacing.xl }}>
            <ShareStrip
              key={label}
              shares={shares.map((share) => ({ key: share.category, value: share.amount, color: categoryColor(share.category), icon: categoryIcon(share.category) }))}
            />
          </View>
          <Card style={{ marginTop: spacing.md, gap: spacing.lg }}>
            {shares.map((share) => (
              // "Other" here is a fold of several categories, so there is no one list behind it.
              <Pressable
                key={share.category}
                disabled={share.category === 'other'}
                onPress={() => entries({ category: share.category })}
                accessibilityRole={share.category === 'other' ? undefined : 'button'}
                accessibilityLabel={share.category === 'other' ? undefined : t('seeEntries', { name: t(`cat.${share.category}` as 'cat.food') })}
                style={({ pressed }) => ({ flexDirection: layout.row, alignItems: 'center', gap: spacing.md, opacity: pressed ? 0.6 : 1 })}
              >
                <CategoryBadge icon={categoryIcon(share.category)} color={categoryColor(share.category)} size={38} />
                <Text size={15} weight="medium" numberOfLines={1} style={{ flex: 1 }} align={layout.textAlign}>
                  {t(`cat.${share.category}` as 'cat.food')}
                </Text>
                <Text size={13} color={colors.muted}>{num(Math.round((share.amount / total) * 100), 0)}%</Text>
                <Text size={15} weight="semibold">{money(share.amount, undefined, { decimals: 0, bare: true })}</Text>
                {share.category === 'other' ? <View style={{ width: 16 }} /> : <Icon name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={16} color={colors.faint} />}
              </Pressable>
            ))}
          </Card>

          <Card style={{ marginTop: spacing.lg, padding: spacing.xl, gap: spacing.md }}>
            <View style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
              <Text weight="semibold" size={18}>
                {t('trend')}
              </Text>
              <Text size={12} color={colors.muted}>
                {t('avgDay')} {money(avg, undefined, { decimals: 0 })}
              </Text>
            </View>
            <Bars key={label} data={chartData} height={150} formatPeak={(value) => num(value, 0)} />
            {withdrawn > 0 ? (
              <Text size={12} color={colors.muted} align={layout.textAlign}>
                {t('todayWithdrawals')} {money(withdrawn)}
              </Text>
            ) : null}
          </Card>

          <Card style={{ marginTop: spacing.lg, padding: spacing.xl, gap: spacing.md }}>
            <Text weight="semibold" size={18} align={layout.textAlign}>
              {t('topPlaces')}
            </Text>
            {places.length === 0 ? (
              <Text size={12} color={colors.muted} align={layout.textAlign}>
                {t('noPlaces')}
              </Text>
            ) : (
              places.map((place) => (
                <Pressable key={place.merchant} onPress={() => entries({ text: place.merchant })} accessibilityRole="button" accessibilityLabel={t('seeEntries', { name: place.merchant })} style={({ pressed }) => ({ flexDirection: layout.row, alignItems: 'center', gap: spacing.md, opacity: pressed ? 0.6 : 1 })}>
                  <View style={styles.placeBadge}>
                    <Icon name="storefront-outline" weight="duotone" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text size={15} weight="medium" align={layout.textAlign} numberOfLines={1}>
                      {place.merchant}
                    </Text>
                    <Text size={12} color={colors.muted} align={layout.textAlign}>
                      {place.count} {lang === 'ar' ? 'عملية' : place.count === 1 ? 'visit' : 'visits'}
                    </Text>
                  </View>
                  <Text size={15} weight="semibold">
                    {money(place.amount, undefined, { decimals: 0 })}
                  </Text>
                </Pressable>
              ))
            )}
          </Card>
        </>
      )}
      {/* Always here: a month with nothing yet still has the ones before it. */}
      {state.txns.length ? <Button label={t('recapOpen')} icon="image-outline" variant="soft" style={{ marginTop: spacing.lg }} onPress={() => nav.go('recap')} /> : null}
      <View style={{ height: spacing.xxl }} />
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  placeBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primaryFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
