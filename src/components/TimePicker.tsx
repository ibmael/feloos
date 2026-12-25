import React from 'react';
import { View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { useStore } from '../store';
import { timeLabel } from '../lib/dates';
import { Chip, IconButton, Text, useLayout } from './ui';

const STEP = 15;
const DAY = 24 * 60;
const USUAL = ['09:00', '14:00', '20:00', '22:00'];

/** Picks a time of day without typing: the usual ones, or a quarter of an hour at a time. */
export function TimePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t, lang } = useStore();
  const layout = useLayout();
  const move = (step: number) => {
    const [hours, minutes] = value.split(':').map(Number);
    const next = (hours * 60 + minutes + step + DAY) % DAY;
    onChange(`${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`);
  };
  return (
    <View style={{ gap: spacing.md }}>
      <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.card }}>
        <IconButton icon="minus" background={colors.primaryFaint} color={colors.primary} accessibilityLabel={t('timeEarlier')} onPress={() => move(-STEP)} />
        <Text weight="bold" size={36} align="center" style={{ flex: 1 }} accessibilityLiveRegion="polite">
          {timeLabel(value, lang)}
        </Text>
        <IconButton icon="plus" background={colors.primaryFaint} color={colors.primary} accessibilityLabel={t('timeLater')} onPress={() => move(STEP)} />
      </View>
      <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
        {USUAL.map((time) => <Chip key={time} label={timeLabel(time, lang)} active={time === value} onPress={() => onChange(time)} />)}
      </View>
    </View>
  );
}
