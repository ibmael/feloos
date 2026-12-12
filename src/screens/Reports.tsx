import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, CategoryBadge, EmptyState, Header, Screen, Segmented, Text, useLayout } from '../components/ui';
import { Bars, Donut } from '../components/charts';
import { useStore } from '../store';
import { monthKey, monthRange, weekRange, dayLabel } from '../lib/dates';
import { byCategory, dailySeries, spendTotal, topPlaces } from '../lib/selectors';
import { categoryColor, categoryIcon, categoryTint } from '../lib/categories';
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
  const places = topPlaces(state, range, 4);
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
    return buckets.map((value, index) => ({ label: `W${index + 1}`, value }));
  }, [period, series, lang]);

  const change = total - prevTotal;
  const pct = prevTotal > 0 ? Math.round((Math.abs(change) / prevTotal) * 100) : 0;
  const donutSlices = slices.slice(0, 5).map((slice) => ({ value: slice.amount, color: categoryColor(slice.category) }));
  const topShare = slices[0];
  const avg = series.length ? total / series.filter((point) => point.amount > 0).length || 1 : 0;

  return (
    <Screen>
      <Header title={t('reportsTitle')} subtitle={t('trend')} large />
      <Button style={{marginBottom:spacing.md}} label={t('calendarTitle')} icon="calendar-month-outline" variant="soft" onPress={()=>nav.go('calendar')}/>

      <Segmented
        options={[
          { value: 'week', label: t('week') },
          { value: 'month', label: t('month') },
        ]}
        value={period}
        onChange={(next) => setPeriod(next)}
      />

      <Card style={{ marginTop: spacing.lg, gap: 6 }}>
        <Text size={12} color={colors.muted} align={layout.textAlign}>
          {t('spentTotal')} · {label}
        </Text>
        <Text weight="bold" size={30} style={{ letterSpacing: -0.8 }}>
          {money(total, undefined, { decimals: 0 })}
        </Text>
        {prevTotal > 0 ? (
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 4 }}>
            <MaterialCommunityIcons
              name={change >= 0 ? 'trending-up' : 'trending-down'}
              size={14}
              color={change >= 0 ? colors.danger : colors.positive}
            />
            <Text size={12} color={change >= 0 ? colors.danger : colors.positive} weight="medium">
              {num(pct, 0)}% {t('vsLastPeriod', { period: label })}
            </Text>
          </View>
        ) : null}
      </Card>

      {slices.length === 0 ? (
        <EmptyState icon="chart-donut" title={t('noData')} />
      ) : (
        <>
          <Card style={{ marginTop: spacing.lg, gap: spacing.lg }}>
            <Text weight="semibold" size={15} align={layout.textAlign}>
              {t('byCategory')}
            </Text>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.lg }}>
              <Donut
                slices={donutSlices}
                size={140}
                thickness={16}
                centerValue={money(total, undefined, { decimals: 0, bare: true })}
                centerLabel={t('spentTotal')}
              />
              <View style={{ flex: 1, gap: spacing.sm }}>
                {slices.slice(0, 4).map((slice) => (
                  <View key={slice.category} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
                    <View style={[styles.legendDot, { backgroundColor: categoryColor(slice.category) }]} />
                    <Text size={12} color={colors.inkSoft} numberOfLines={1} style={{ flex: 1 }} align={layout.textAlign}>
                      {t(`cat.${slice.category}` as 'cat.food')}
                    </Text>
                    <Text size={12} weight="semibold" color={colors.ink}>
                      {num(Math.round(slice.share * 100), 0)}%
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </Card>

          <Card style={{ marginTop: spacing.lg, gap: spacing.md }}>
            <View style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
              <Text weight="semibold" size={15}>
                {t('trend')}
              </Text>
              <Text size={12} color={colors.muted}>
                {t('avgDay')} {money(avg, undefined, { decimals: 0 })}
              </Text>
            </View>
            <Bars data={chartData} height={120} />
          </Card>

          <Card style={{ marginTop: spacing.lg, gap: spacing.md }}>
            <Text weight="semibold" size={15} align={layout.textAlign}>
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
                    <MaterialCommunityIcons name="storefront-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text size={13} weight="medium" align={layout.textAlign} numberOfLines={1}>
                      {place.merchant}
                    </Text>
                    <Text size={11} color={colors.muted} align={layout.textAlign}>
                      {place.count} {lang === 'ar' ? 'عملية' : place.count === 1 ? 'visit' : 'visits'}
                    </Text>
                  </View>
                  <Text size={13} weight="semibold">
                    {money(place.amount, undefined, { decimals: 0 })}
                  </Text>
                </View>
              ))
            )}
          </Card>

          {topShare ? (
            <Card style={{ marginTop: spacing.lg, backgroundColor: colors.primaryFaint, borderColor: colors.primaryFaint }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <CategoryBadge
                  icon={categoryIcon(topShare.category) as never}
                  color={categoryColor(topShare.category)}
                  tint={colors.white}
                />
                <View style={{ flex: 1 }}>
                  <Text size={11} color={colors.primary} weight="semibold">
                    {t('insight')}
                  </Text>
                  <Text size={13} color={colors.inkSoft} align={layout.textAlign}>
                    {lang === 'ar'
                      ? `${t(`cat.${topShare.category}` as 'cat.food')} هي أكبر فئة: ${num(Math.round(topShare.share * 100), 0)}% من صرفك (${money(topShare.amount, undefined, { decimals: 0 })}).`
                      : `${t(`cat.${topShare.category}` as 'cat.food')} is your top category at ${num(Math.round(topShare.share * 100), 0)}% of spending (${money(topShare.amount, undefined, { decimals: 0 })}).`}
                  </Text>
                </View>
              </View>
            </Card>
          ) : null}
        </>
      )}
      <View style={{ height: spacing.xxl }} />
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  placeBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
