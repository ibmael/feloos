import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { dayMonth, fromISO, inDays, lastMonths, monthKey, monthLabel, monthName, monthRange } from '../lib/dates';
import { tick } from '../lib/haptics';
import { budgetedSpend, incomeTotal, monthBudgetTotal, monthLine, monthProjection } from '../lib/selectors';
import { useStore } from '../store';
import { colors, family, spacing } from '../theme';
import { Icon } from './Icon';
import { CountUp, useReveal } from './motion';
import { Card, Text, useLayout, type IconName } from './ui';
import type { Nav } from '../nav';

const HEIGHT = 136;
const TOP = 12;
const SIDE = 9;

/** Flat while nothing is spent, a soft rise where something is. It never dips. */
function curve(points: { x: number; y: number }[]): string {
  return points.slice(1).reduce((path, point, index) => {
    const from = points[index];
    if (point.y === from.y) return `${path} L${point.x} ${point.y}`;
    const middle = (from.x + point.x) / 2;
    return `${path} C${middle} ${from.y} ${middle} ${point.y} ${point.x} ${point.y}`;
  }, `M${points[0].x} ${points[0].y}`);
}

/**
 * The month as juice filling up, against the line the month before left behind. A finger
 * along it reads any day, and the big number above answers for that day.
 */
export function MonthCard({ nav }: { nav: Nav }) {
  const { state, t, lang, money } = useStore();
  const layout = useLayout();
  const { fontScale } = useWindowDimensions();
  const months = useMemo(() => lastMonths(7), []);
  const [month, setMonth] = useState(months[0]);
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (release.current) clearTimeout(release.current); }, []);
  const drawn = useReveal(1000);

  const { days, before, length } = useMemo(() => monthLine(state, month), [state, month]);
  const previous = monthKey(new Date(fromISO(`${month}-01`).getFullYear(), fromISO(`${month}-01`).getMonth() - 1, 1));
  const running = month === monthKey(new Date());
  const at = picked ?? days.length - 1;
  const spent = days[at] ?? 0;
  const whole = (value: number) => money(value, undefined, { decimals: 0 });

  // The same number of days of each month, or all of both when this one is over.
  const base = running ? before[Math.min(days.length, before.length) - 1] ?? 0 : before[before.length - 1] ?? 0;
  const change = Math.round((days[days.length - 1] ?? 0) - base);
  const compared = base > 0 ? `${t(change === 0 ? 'recapSame' : change < 0 ? 'recapLess' : 'recapMore', { amount: whole(Math.abs(change)) })} ${t(running ? 'recapSameDays' : 'recapThan', { month: monthName(previous, lang) })}` : null;
  const today = spent - (days[at - 1] ?? 0);
  const label = picked === null ? t('expensesIn', { month: monthLabel(month, lang) }) : t('monthUpTo', { day: dayMonth(`${month}-${String(at + 1).padStart(2, '0')}`, lang) });
  const note = picked === null ? compared : today > 0 ? t('monthThatDay', { amount: whole(today) }) : t('monthQuietDay');

  const top = Math.max(1, days[days.length - 1] ?? 0, before[before.length - 1] ?? 0);
  const place = (index: number, value: number) => {
    const along = SIDE + (index / (length - 1)) * (width - SIDE * 2);
    return { x: layout.isRTL ? width - along : along, y: HEIGHT - 2 - (value / top) * (HEIGHT - TOP - 2) };
  };
  const now = days.map((value, index) => place(index, value));
  const old = before.map((value, index) => place(index, value));
  const line = now.length ? curve(now) : '';
  const dot = now[at];

  const read = (event: GestureResponderEvent) => {
    if (release.current) clearTimeout(release.current);
    const x = event.nativeEvent.locationX;
    const share = ((layout.isRTL ? width - x : x) - SIDE) / (width - SIDE * 2);
    const day = Math.max(0, Math.min(days.length - 1, Math.round(share * (length - 1))));
    if (day !== picked) tick();
    setPicked(day);
  };
  // Long enough to read after lifting the finger, then back to the whole month.
  const letGo = () => { release.current = setTimeout(() => setPicked(null), 1400); };

  // `months` runs from the newest back, so a step forward in time is a step down the list.
  const step = (by: 1 | -1, name: string, icon: IconName) => {
    const target = months[months.indexOf(month) - by];
    return (
      <Pressable onPress={() => { if (target) { setPicked(null); setMonth(target); } }} disabled={!target} hitSlop={12} accessibilityRole="button" accessibilityLabel={name}>
        <Icon name={icon} size={24} color={target ? colors.primary : colors.borderStrong} />
      </Pressable>
    );
  };

  const amount = whole(spent);
  const size = Math.min(36, Math.floor(width / (Math.max(1, amount.length) * 0.68 * Math.max(1, fontScale))) || 36);
  const figure = { fontFamily: family('bold'), fontSize: size, lineHeight: 50, color: colors.ink, textAlign: layout.textAlign } as const;

  const income = incomeTotal(state, monthRange(month));
  const limit = monthBudgetTotal(state);
  const left = limit - budgetedSpend(state, monthRange(month));
  const projection = monthProjection(state);
  const bill = projection.counted[0];

  const fact = (name: string, value: string, color: string, onPress?: () => void) => (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, minHeight: 32 }}>
      <Text size={14} color={colors.muted} align={layout.textAlign} style={{ flex: 1 }}>{name}</Text>
      <Text size={15} weight="semibold" color={color}>{value}</Text>
    </Pressable>
  );
  const key = (name: string, dashed: boolean) => (
    <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6 }}>
      <Svg width={18} height={4}><Line x1={1} y1={2} x2={17} y2={2} stroke={dashed ? colors.faint : colors.ink} strokeWidth={dashed ? 1.5 : 2.5} strokeDasharray={dashed ? '4 3' : undefined} strokeLinecap="round" /></Svg>
      <Text size={12} color={colors.muted}>{name}</Text>
    </View>
  );

  return (
    <Card padded={false} style={{ paddingVertical: spacing.xl }}>
      <View style={{ paddingHorizontal: spacing.xl }} onLayout={(event) => setWidth(event.nativeEvent.layout.width - spacing.xl * 2)}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', justifyContent: 'space-between' }}>
          <Text size={14} weight="medium" color={colors.muted} align={layout.textAlign} style={{ flex: 1 }}>{label}</Text>
          <View style={{ flexDirection: layout.row, gap: spacing.lg }}>
            {step(-1, t('calendarPrev'), layout.isRTL ? 'chevron-right' : 'chevron-left')}
            {step(1, t('calendarNext'), layout.isRTL ? 'chevron-left' : 'chevron-right')}
          </View>
        </View>
        {/* Under a moving finger the number has to keep up, so it does not count. */}
        {picked === null ? <CountUp value={spent} format={whole} textStyle={figure} /> : <Animated.Text style={[{ fontVariant: ['tabular-nums'] }, figure]}>{amount}</Animated.Text>}
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6, minHeight: 22 }}>
          {picked === null && compared && change !== 0 ? <Icon name={change < 0 ? 'trending-down' : 'trending-up'} size={17} color={change < 0 ? colors.positive : colors.danger} /> : null}
          {note ? <Text size={13} weight="medium" color={picked !== null || change === 0 ? colors.inkSoft : change < 0 ? colors.positive : colors.danger} align={layout.textAlign} style={{ flex: 1 }}>{note}</Text> : null}
        </View>

        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={[t('expensesIn', { month: monthLabel(month, lang) }), whole(days[days.length - 1] ?? 0), compared].filter(Boolean).join('، ')}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderGrant={read}
          onResponderMove={read}
          onResponderRelease={letGo}
          onResponderTerminate={letGo}
          style={{ height: HEIGHT, marginTop: spacing.sm }}
        >
          {width > 0 ? (
            <View pointerEvents="none" style={[styles.window, { width: width * drawn }, layout.isRTL ? { right: 0 } : { left: 0 }]}>
              <Svg width={width} height={HEIGHT} style={[{ position: 'absolute', top: 0 }, layout.isRTL ? { right: 0 } : { left: 0 }]}>
                <Defs>
                  <LinearGradient id="juice" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={colors.brand} stopOpacity={0.95} />
                    <Stop offset="1" stopColor={colors.brand} stopOpacity={0.35} />
                  </LinearGradient>
                </Defs>
                {now.length > 1 ? <Path d={`${line} L${now[now.length - 1].x} ${HEIGHT} L${now[0].x} ${HEIGHT} Z`} fill="url(#juice)" /> : null}
                {base > 0 || before[before.length - 1] > 0 ? <Path d={curve(old)} stroke={colors.faint} strokeWidth={1.5} strokeDasharray="4 4" fill="none" /> : null}
                {now.length > 1 ? <Path d={line} stroke={colors.ink} strokeWidth={2.5} strokeLinecap="round" fill="none" /> : null}
                {picked !== null && dot ? <Line x1={dot.x} y1={0} x2={dot.x} y2={HEIGHT} stroke={colors.ink} strokeWidth={1} strokeOpacity={0.35} /> : null}
                {dot ? <Circle cx={dot.x} cy={Math.min(dot.y, HEIGHT - 8)} r={6.5} fill={colors.coin} stroke={colors.card} strokeWidth={2.5} /> : null}
              </Svg>
            </View>
          ) : null}
        </View>
        {/* The first and last day at their own ends, so the direction of time is never a guess. */}
        <View style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center', marginTop: 6 }}>
          <Text size={12} color={colors.muted}>1</Text>
          <View style={{ flexDirection: layout.row, gap: spacing.lg }}>
            {key(monthName(month, lang), false)}
            {before[before.length - 1] > 0 ? key(monthName(previous, lang), true) : null}
          </View>
          <Text size={12} color={colors.muted}>{String(length)}</Text>
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: spacing.md, marginHorizontal: spacing.xl }} />
      <View style={{ paddingHorizontal: spacing.xl, gap: 2 }}>
        {limit > 0
          ? fact(t(left < 0 ? 'budgetGone' : 'budgetLeft'), whole(Math.abs(left)), left < 0 ? colors.danger : colors.ink, () => nav.go('budgets'))
          : <Pressable onPress={() => nav.go('budgets')} accessibilityRole="button" hitSlop={6} style={{ alignSelf: layout.start, minHeight: 32, justifyContent: 'center' }}><Text size={14} weight="semibold" color={colors.primary}>{t('addBudget')}</Text></Pressable>}
        {income > 0 ? fact(t('income'), whole(income), colors.positive) : null}
        {/* What the month ends with, clearly not the balance: it subtracts the bills
            still to come out. It is about now, so an older month does not carry it. */}
        {running ? (
          <>
            {fact(t('projectedLeft'), whole(projection.projected), projection.projected < 0 ? colors.danger : colors.ink, () => nav.go('recurring'))}
            {bill ? (
              <Text size={12} color={bill.daysAway <= 0 ? colors.warn : colors.muted} align={layout.textAlign}>
                {t(bill.daysAway < 0 ? 'billLate' : 'billNext', { title: bill.rule.title, when: inDays(Math.max(0, bill.daysAway), lang), amount: whole(bill.amount) })}
              </Text>
            ) : null}
            {projection.uncounted.length ? (
              <Text size={12} color={colors.danger} align={layout.textAlign}>
                {t('projectedUncounted', { list: projection.uncounted.map((rule) => rule.title).join(layout.isRTL ? '، ' : ', ') })}
              </Text>
            ) : null}
          </>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ window: { position: 'absolute', top: 0, height: HEIGHT, overflow: 'hidden' } });
