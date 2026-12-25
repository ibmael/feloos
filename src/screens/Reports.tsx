import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, spacing, themedStyles } from '../theme';
import { Button, Card, CategoryBadge, EmptyState, Header, IconButton, Screen, Segmented, Text, useLayout, type IconName } from '../components/ui';
import { Bars, ShareStrip } from '../components/charts';
import { useStore } from '../store';
import { monthKey, monthRange, weekRange, dayLabel } from '../lib/dates';
import { byCategory, dailyMoney, dailySeries, spendTotal, topPlaces } from '../lib/selectors';
import { categoryColor, categoryIcon } from '../lib/categories';
import type { Nav } from '../nav';

export function Reports({ nav }: { nav: Nav }) {
  const { state, t, lang, money, num } = useStore();
  const layout = useLayout();
  const [period, setPeriod] = useState<'week' | 'month'>('month');

  const { range, previous, label } = useMemo(() => {
    const now = new Date();
    if (period === 'week') {
      const current = weekRange(now);
      const prev = weekRange(new Date(now.getTime() - 7 * 86400000));
      return { range: current, previous: prev, label: t('week') };
    }
    const key = monthKey(now);
    const prevKey = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    return { range: monthRange(key), previous: monthRange(prevKey), label: t('month') };
  }, [period, t]);

  const total = spendTotal(state, range);
  const prevTotal = spendTotal(state, previous);
  const slices = byCategory(state, range);
  const places = topPlaces(state, range, 3);
  const series = dailySeries(state, range);

  const chartData = useMemo(() => {
    if (period === 'week') {
      return series.map((point) => ({ label: dayLabel(point.date, lang).split(' ')[0].slice(0, 3), value: point.amount }));
    }
    const buckets = [0, 0, 0, 0, 0];
    series.forEach((point, index) => {
      const bucket = Math.min(4, Math.floor(index / 7));
      buckets[bucket] += point.amount;
    });
    return buckets.map((value, index) => ({ label: `${index * 7 + 1}–${index === 4 ? series.length : index * 7 + 7}`, value }));
  }, [period, series, lang]);

  const withdrawn = dailyMoney(state).withdrawals;
  const change = total - prevTotal;
  const pct = prevTotal > 0 ? Math.round((Math.abs(change) / prevTotal) * 100) : 0;
  // The four biggest by name; the rest folds into "other" so the strip always adds up.
  const named = slices.filter((slice) => slice.category !== 'other').slice(0, 4);
  const rest = total - named.reduce((sum, slice) => sum + slice.amount, 0);
  const shares = [...named.map(({ category, amount }) => ({ category, amount })), ...(rest > 0.5 ? [{ category: 'other' as const, amount: rest }] : [])];
  const avg = series.length ? total / series.filter((point) => point.amount > 0).length || 1 : 0;

  return (
    <Screen>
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
        onChange={(next) => setPeriod(next)}
      />

      {slices.length === 0 ? (
        <EmptyState icon="chart-donut" title={t('noData')} />
      ) : (
        <>
          <View style={{ marginTop: spacing.xl, gap: spacing.xs }}>
            <Text size={14} color={colors.muted} align={layout.textAlign}>{t('spentTotal')}</Text>
            <Text weight="bold" size={44} align={layout.textAlign} numberOfLines={1} adjustsFontSizeToFit>
              {money(total, undefined, { decimals: 0 })}
            </Text>
            {prevTotal > 0 ? (
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6 }}>
                <Icon name={change >= 0 ? 'trending-up' : 'trending-down'} size={18} color={change >= 0 ? colors.danger : colors.positive} />
                <Text size={13} color={change >= 0 ? colors.danger : colors.positive} weight="medium">
                  {num(pct, 0)}% {t('vsLastPeriod', { period: label })}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={{ marginTop: spacing.xl }}>
            <ShareStrip
              key={period}
              shares={shares.map((share) => ({ key: share.category, value: share.amount, color: categoryColor(share.category), icon: categoryIcon(share.category) }))}
            />
          </View>
          <Card style={{ marginTop: spacing.md, gap: spacing.lg }}>
            {shares.map((share) => (
              <View key={share.category} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <CategoryBadge icon={categoryIcon(share.category)} color={categoryColor(share.category)} size={38} />
                <Text size={15} weight="medium" numberOfLines={1} style={{ flex: 1 }} align={layout.textAlign}>
                  {t(`cat.${share.category}` as 'cat.food')}
                </Text>
                <Text size={13} color={colors.muted}>{num(Math.round((share.amount / total) * 100), 0)}%</Text>
                <Text size={15} weight="semibold">{money(share.amount, undefined, { decimals: 0, bare: true })}</Text>
              </View>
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
            <Bars key={period} data={chartData} height={150} formatPeak={(value) => num(value, 0)} />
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
                <View key={place.merchant} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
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
                </View>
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
