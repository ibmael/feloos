import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Icon } from './Icon';
import { Sheet, Text, useLayout } from './ui';
import { useStore } from '../store';
import { colors, radius, spacing } from '../theme';
import { fromISO, isoDate, monthLabel, monthKey } from '../lib/dates';

const pad = (value: number) => `${value}`.padStart(2, '0');

/** 2026-12-13 -> "13 ديسمبر 2026" in Arabic, "13 December 2026" in English. */
export function dateLabel(iso: string, lang: 'ar' | 'en'): string {
  const date = fromISO(iso);
  const [year, month] = iso.split('-').map(Number);
  const label = monthLabel(`${year}-${pad(month)}`, lang);
  const monthName = label.replace(` ${year}`, '');
  return `${date.getDate()} ${monthName} ${year}`;
}

/**
 * A date the app can show and edit: the field opens a month grid in the app's own
 * palette instead of a typed string or the stock Android dialog. The value is always
 * a local calendar day (YYYY-MM-DD), built from year, month and day, so a date never
 * drifts by a day through a UTC round trip.
 */
export function DateField({
  label,
  value,
  onChange,
  allowEmpty = false,
  hint,
  plain = false,
}: {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  allowEmpty?: boolean;
  hint?: string;
  /** One line inside a list card, instead of a boxed field. */
  plain?: boolean;
}) {
  const { t, lang } = useStore();
  const layout = useLayout();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(() => monthKey(value ? fromISO(value) : new Date()));
  const today = isoDate(new Date());

  const days = useMemo(() => {
    const [year, month] = cursor.split('-').map(Number);
    const first = new Date(year, month - 1, 1);
    const count = new Date(year, month, 0).getDate();
    // From Saturday, the same as the calendar page.
    const lead = (first.getDay() + 1) % 7;
    return { count, lead };
  }, [cursor]);

  const shift = (delta: number) => {
    const [year, month] = cursor.split('-').map(Number);
    const next = new Date(year, month - 1 + delta, 1);
    setCursor(monthKey(next));
  };

  const pick = (day: number) => {
    const [year, month] = cursor.split('-').map(Number);
    onChange(`${year}-${pad(month)}-${pad(day)}`);
    setOpen(false);
  };

  const openSheet = () => {
    setCursor(monthKey(value ? fromISO(value) : new Date()));
    setOpen(true);
  };

  const weekday = (index: number) =>
    lang === 'ar'
      ? ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'][index]
      : ['S', 'S', 'M', 'T', 'W', 'T', 'F'][index];

  return (
    <>
      {plain ? (
        <Pressable
          onPress={openSheet}
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${value ? dateLabel(value, lang) : t('pickDate')}`}
          style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md, minHeight: 54 }}
        >
          <Icon name="calendar" size={21} color={colors.primary} />
          <Text size={15} style={{ flex: 1 }} align={layout.textAlign}>{label}</Text>
          <Text size={15} weight="semibold">{value === today ? t('today') : value ? dateLabel(value, lang) : t('pickDate')}</Text>
        </Pressable>
      ) : <Pressable
        onPress={openSheet}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? dateLabel(value, lang) : t('pickDate')}`}
        style={{
          gap: 6,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          borderRadius: radius.md,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm + 2,
        }}
      >
        <Text size={12} color={colors.muted} align={layout.textAlign}>
          {label}
        </Text>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <Icon name="calendar-blank-outline" size={18} color={colors.primary} />
          <Text weight="semibold" size={14} style={{ flex: 1 }} align={layout.textAlign}>
            {value ? dateLabel(value, lang) : t('pickDate')}
          </Text>
          <Icon name="chevron-down" size={18} color={colors.faint} />
        </View>
        {hint ? (
          <Text size={12} color={colors.danger} align={layout.textAlign}>
            {hint}
          </Text>
        ) : null}
      </Pressable>}

      <Sheet visible={open} onClose={() => setOpen(false)} title={label} icon="calendar">
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', justifyContent: 'space-between' }}>
            <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityLabel={t('previousMonth')}>
              <Icon name={layout.isRTL ? 'chevron-right' : 'chevron-left'} size={22} color={colors.primary} />
            </Pressable>
            <Text weight="bold" size={15}>
              {monthLabel(cursor, lang)}
            </Text>
            <Pressable onPress={() => shift(1)} hitSlop={10} accessibilityLabel={t('nextMonth')}>
              <Icon name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={22} color={colors.primary} />
            </Pressable>
          </View>

          <View style={{ flexDirection: layout.row }}>
            {[0, 1, 2, 3, 4, 5, 6].map((index) => (
              <Text key={index} size={12} color={colors.faint} align="center" style={{ flex: 1 }}>
                {weekday(index)}
              </Text>
            ))}
          </View>

          <View style={{ gap: 4 }}>
            {Array.from({ length: Math.ceil((days.lead + days.count) / 7) }, (_, week) => (
              <View key={week} style={{ flexDirection: layout.row, gap: 4 }}>
                {Array.from({ length: 7 }, (_, index) => {
                  const day = week * 7 + index - days.lead + 1;
                  if (day < 1 || day > days.count) return <View key={index} style={{ flex: 1, height: 40 }} />;
                  const iso = `${cursor}-${pad(day)}`;
                  const active = iso === value;
                  const isToday = iso === today;
                  return (
                    <Pressable
                      key={index}
                      onPress={() => pick(day)}
                      accessibilityRole="button"
                      accessibilityLabel={dateLabel(iso, lang)}
                      style={{
                        flex: 1,
                        height: 40,
                        borderRadius: radius.sm,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: active ? colors.primaryButton : isToday ? colors.primaryFaint : 'transparent',
                      }}
                    >
                      <Text
                        size={13}
                        weight={active || isToday ? 'semibold' : 'regular'}
                        color={active ? colors.onPrimary : isToday ? colors.primary : colors.ink}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
            <Pressable
              onPress={() => {
                onChange(today);
                setOpen(false);
              }}
              accessibilityRole="button"
              style={{ flex: 1, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.primaryFaint, alignItems: 'center' }}
            >
              <Text weight="semibold" size={13} color={colors.primary}>
                {t('today')}
              </Text>
            </Pressable>
            {allowEmpty ? (
              <Pressable
                onPress={() => {
                  onChange('');
                  setOpen(false);
                }}
                accessibilityRole="button"
                style={{ flex: 1, paddingVertical: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
              >
                <Text weight="semibold" size={13} color={colors.muted}>
                  {t('clear')}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Sheet>
    </>
  );
}
