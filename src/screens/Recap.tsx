import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { FadeIn, PopIn, motionAllowed } from '../components/motion';
import { SubPage } from '../components/SubPage';
import { WAVE, Water } from '../components/Water';
import { Button, Card, EmptyState, IconButton, Text, Toggle, useLayout, type IconName } from '../components/ui';
import { categoryColor, categoryIcon } from '../lib/categories';
import { dayMonth, monthKey, monthLabel, monthName } from '../lib/dates';
import { monthRecap, type MonthRecap } from '../lib/selectors';
import { shareView } from '../lib/shareImage';
import { useStore } from '../store';
import { colors, spacing } from '../theme';
import type { Nav } from '../nav';

const COIN = 92;

function entries(count: number, lang: 'ar' | 'en'): string {
  if (lang === 'en') return `${count} ${count === 1 ? 'entry' : 'entries'}`;
  if (count === 1) return 'عملية واحدة';
  if (count === 2) return 'عمليتين';
  return `${count} ${count % 100 >= 3 && count % 100 <= 10 ? 'عمليات' : 'عملية'}`;
}

/** The month as one picture: what was spent, and the biggest category afloat on it. This is what gets shared. */
function Poster({ recap, amounts, view }: { recap: MonthRecap; amounts: boolean; view: React.RefObject<React.ComponentRef<typeof View> | null> }) {
  const { t, lang, money, num } = useStore();
  const layout = useLayout();
  const [width, setWidth] = useState(0);
  const drift = useRef(new Animated.Value(motionAllowed() ? 0 : 1)).current;
  useEffect(() => {
    if (!motionAllowed()) return;
    const animation = Animated.timing(drift, { toValue: 1, duration: 2200, easing: Easing.out(Easing.quad), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [drift]);

  const month = monthName(recap.month, lang);
  const previous = monthName(recap.previous, lang);
  const change = recap.spent - recap.before;
  const percent = recap.before > 0 ? Math.round((Math.abs(change) / recap.before) * 100) : null;
  const less = change < 0;
  const against = t(recap.soFar ? 'recapSameDays' : 'recapThan', { month: previous });
  const whole = (value: number) => money(value, undefined, { decimals: 0 });

  // Without the amounts the picture still says something: how the month compares.
  const label = amounts || percent !== null ? t('recapSpent', { month }) : t('recapRecorded', { month });
  const headline = amounts ? whole(recap.spent) : percent !== null ? t(percent === 0 ? 'recapSame' : less ? 'recapLess' : 'recapMore', { amount: `${num(percent, 0)}%` }) : entries(recap.count, lang);
  const note = percent === null ? null
    : amounts ? `${t(percent === 0 ? 'recapSame' : less ? 'recapLess' : 'recapMore', { amount: `${whole(Math.abs(change))} (${num(percent, 0)}%)` })} ${against}`
      : against;
  const { top } = recap;

  return (
    <View ref={view} collapsable={false} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.poster, { backgroundColor: colors.onBrand }]}>
      <View style={styles.above}>
        <View style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center' }}>
          <Text weight="semibold" size={15} color={colors.onBrandSoft}>{t('recapOf', { month: monthLabel(recap.month, lang) })}</Text>
          <Text weight="bold" size={20} color={colors.brand}>{t('appName')}</Text>
        </View>
        <Text size={16} color={colors.onBrandSoft} align={layout.textAlign} style={{ marginTop: spacing.xl }}>{label}</Text>
        <Text weight="bold" size={Math.min(50, (width - 48) / (headline.length * 0.6 || 1))} color={colors.white} align={layout.textAlign} numberOfLines={1}>{headline}</Text>
        {note ? <Text weight="medium" size={15} color={colors.onBrandSoft} align={layout.textAlign}>{note}</Text> : null}
      </View>
      {width ? (
        <View style={{ marginTop: COIN }}>
          <Water color={colors.brandLine} width={width} drift={drift} turns={-1} top={-WAVE * 1.35} />
          <View style={[styles.deep, { top: -WAVE * 0.36 - 1, backgroundColor: colors.brandLine }]} />
          <PopIn delay={250} style={[styles.coin, { left: (width - COIN) / 2 }]}>
            <View style={[styles.disc, { backgroundColor: categoryColor(top.category) }]}>
              <Icon name={categoryIcon(top.category)} weight="regular" size={44} color={colors.white} />
            </View>
          </PopIn>
          <Water color={colors.brand} width={width} drift={drift} turns={1} top={-WAVE / 2} />
          <View style={[styles.deep, { top: WAVE / 2 - 1, backgroundColor: colors.brand }]} />
          <View style={styles.below}>
            <Text size={14} color={colors.onBrandMuted} align="center">{t('recapTop')}</Text>
            <Text weight="bold" size={26} color={colors.onBrand} align="center">{t(`cat.${top.category}` as 'cat.food')}</Text>
            <Text weight="semibold" size={16} color={colors.onBrand} align="center">
              {amounts ? `${whole(top.amount)} · ` : ''}{t('recapShare', { percent: `${num(Math.round(top.share * 100), 0)}%` })}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function Recap({ nav, start }: { nav: Nav; start?: string }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const now = monthKey(new Date());
  const [month, setMonth] = useState(start ?? now);
  const [amounts, setAmounts] = useState(true);
  const [busy, setBusy] = useState(false);
  const poster = useRef<React.ComponentRef<typeof View>>(null);

  const first = state.txns.reduce((oldest, txn) => (txn.date.slice(0, 7) < oldest ? txn.date.slice(0, 7) : oldest), now);
  const step = (by: 1 | -1) => {
    const [year, index] = month.split('-').map(Number);
    return monthKey(new Date(year, index - 1 + by, 1));
  };
  const recap = monthRecap(state, month);
  const whole = (value: number) => money(value, undefined, { decimals: 0 });

  const share = async () => {
    setBusy(true);
    try {
      await shareView(poster, `Feloos-${month}`);
    } catch {
      actions.showToast({ tone: 'warn', title: t('recapShareFailed') });
    } finally {
      setBusy(false);
    }
  };

  const arrow = (by: 1 | -1) => {
    const target = step(by);
    const open = by === 1 ? target <= now : target >= first;
    const forward = (by === 1) !== layout.isRTL;
    // Keeps its place at either end, so the month does not jump sideways.
    return (
      <View style={{ opacity: open ? 1 : 0 }} pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
        <IconButton icon={forward ? 'chevron-right' : 'chevron-left'} color={colors.onBrand} background={colors.onBrandSoft} accessibilityLabel={t(by === 1 ? 'calendarNext' : 'calendarPrev')} onPress={() => setMonth(target)} />
      </View>
    );
  };

  const kept = recap ? recap.income - recap.spent : 0;
  const facts: { icon: IconName; label: string; value: string; detail?: string; color?: string }[] = recap ? [
    ...(recap.income > 0 ? [
      { icon: 'tray-arrow-down' as const, label: t('income'), value: whole(recap.income) },
      { icon: 'wallet-outline' as const, label: t(kept < 0 ? 'recapOverIncome' : 'recapKept'), value: whole(Math.abs(kept)), color: kept < 0 ? colors.danger : colors.positive },
    ] : []),
    { icon: 'calendar', label: t('recapBiggestDay'), detail: dayMonth(recap.day.date, lang), value: whole(recap.day.amount) },
    ...(recap.place ? [{ icon: 'storefront-outline' as const, label: t('recapPlace'), detail: recap.place.merchant, value: whole(recap.place.amount) }] : []),
    ...(recap.grew ? [{ icon: 'trending-up' as const, label: t('recapGrew'), detail: t(`cat.${recap.grew.category}` as 'cat.food'), value: `+${whole(recap.grew.by)}` }] : []),
  ] : [];

  return (
    <SubPage
      id="recap"
      title={t('recapTitle')}
      onBack={nav.back}
      hero={
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          {arrow(-1)}
          <View style={{ flex: 1 }}>
            <Text weight="bold" size={22} align="center" color={colors.onBrand}>{monthLabel(month, lang)}</Text>
            {month === now ? <Text size={13} align="center" color={colors.onBrandMuted}>{t('recapSoFar')}</Text> : null}
          </View>
          {arrow(1)}
        </View>
      }
    >
      {recap ? (
        <FadeIn key={month} offset={22} style={{ gap: spacing.md }}>
          <Poster recap={recap} amounts={amounts} view={poster} />
          <Card style={{ gap: spacing.md }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text size={15} weight="medium" align={layout.textAlign}>{t('recapAmounts')}</Text>
                <Text size={12} color={colors.muted} align={layout.textAlign}>{t('recapAmountsHint')}</Text>
              </View>
              <Toggle label={t('recapAmounts')} value={amounts} onChange={setAmounts} />
            </View>
            <Button label={t('recapShareButton')} icon="image-outline" loading={busy} onPress={() => void share()} />
          </Card>
          <Card style={{ gap: spacing.lg }}>
            {facts.map((fact) => (
              <View key={fact.label} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <Icon name={fact.icon} weight="duotone" size={24} color={colors.primary} />
                <View style={{ flex: 1 }}>
                  <Text size={15} weight="medium" align={layout.textAlign}>{fact.label}</Text>
                  {fact.detail ? <Text size={13} color={colors.muted} align={layout.textAlign} numberOfLines={1}>{fact.detail}</Text> : null}
                </View>
                <Text size={16} weight="semibold" color={fact.color ?? colors.ink}>{fact.value}</Text>
              </View>
            ))}
          </Card>
        </FadeIn>
      ) : (
        <EmptyState icon="chart-donut" title={t('recapEmpty')} />
      )}
    </SubPage>
  );
}

const styles = StyleSheet.create({
  poster: { borderRadius: 34, overflow: 'hidden' },
  above: { paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: 2 },
  deep: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  coin: { position: 'absolute', top: -COIN * 0.72, width: COIN, height: COIN },
  disc: { width: COIN, height: COIN, borderRadius: COIN / 2, alignItems: 'center', justifyContent: 'center' },
  below: { paddingTop: COIN * 0.42, paddingBottom: spacing.xxl, paddingHorizontal: spacing.lg, gap: 2 },
});
