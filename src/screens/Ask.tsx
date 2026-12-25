import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Icon, type IconName } from '../components/Icon';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Card, CategoryBadge, Chip, Field, Text, useLayout, useKeyboardHeight } from '../components/ui';
import { PressScale } from '../components/motion';
import { categoryColor, categoryIcon } from '../lib/categories';
import { useStore } from '../store';
import { askData, type AskAnswer } from '../lib/askData';
import { SubPage } from '../components/SubPage';
import type { Nav } from '../nav';

interface Turn {
  id: string;
  question: string;
  answer: AskAnswer | null;
}

export function Ask({ nav }: { nav: Nav }) {
  const keyboard = useKeyboardHeight();
  const { state, t, lang, money } = useStore();
  const layout = useLayout();
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);

  const suggestions: { text: string; icon: IconName; color: string }[] = [
    { text: t('q1'), icon: categoryIcon('food'), color: categoryColor('food') },
    { text: t('q2'), icon: 'chart-donut', color: categoryColor('bills') },
    { text: t('q3'), icon: 'calendar', color: categoryColor('transport') },
    { text: t('q4'), icon: categoryIcon('fuel'), color: categoryColor('fuel') },
    { text: t('q5'), icon: 'storefront-outline', color: categoryColor('groceries') },
  ];

  const ask = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const answer = askData({ state, question: clean, lang, t, money });
    setTurns((prev) => [{ id: String(Date.now()), question: clean, answer }, ...prev]);
    setQuestion('');
  };

  return (
    <SubPage
      id="ask"
      title={t('askTitle')}
      onBack={nav.back}
      scroll={false}
      hero={
        <>
          <Text weight="bold" size={24} color={colors.onBrand} align={layout.textAlign}>{t('askHello')}</Text>
          <Text size={13} color={colors.onBrandMuted} align={layout.textAlign}>{t('askSub')}</Text>
        </>
      }
    >
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 140, gap: spacing.md }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {turns.length === 0 ? (
          <View style={{ gap: spacing.sm }}>
            {suggestions.map((item) => (
              <PressScale key={item.text} onPress={() => ask(item.text)}>
                <View style={[styles.suggestion, { flexDirection: layout.row }]}>
                  <CategoryBadge icon={item.icon} color={item.color} />
                  <Text size={15} weight="medium" align={layout.textAlign} style={{ flex: 1 }}>
                    {item.text}
                  </Text>
                </View>
              </PressScale>
            ))}
          </View>
        ) : (
          turns.map((turn) => (
            <View key={turn.id} style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: layout.row, justifyContent: layout.end }}>
                <View style={styles.question}>
                  <Text size={13} color={colors.onPrimary} align={layout.textAlign}>
                    {turn.question}
                  </Text>
                </View>
              </View>
              <Card style={{ gap: spacing.sm }}>
                {turn.answer ? (
                  <>
                    <Text size={18} weight="semibold" align={layout.textAlign}>
                      {turn.answer.headline}
                    </Text>
                    {turn.answer.detail ? (
                      <Text size={12} color={colors.muted} align={layout.textAlign}>
                        {turn.answer.detail}
                      </Text>
                    ) : null}
                    {turn.answer.rows?.map((row) => (
                      <View key={row.label} style={[styles.answerRow, { flexDirection: layout.row }]}>
                        <Text size={12} color={colors.inkSoft} style={{ flex: 1 }} align={layout.textAlign}>
                          {row.label}
                        </Text>
                        {row.meta ? (
                          <Text size={12} color={colors.faint}>
                            {row.meta}
                          </Text>
                        ) : null}
                        <Text size={12} weight="semibold">
                          {row.value}
                        </Text>
                      </View>
                    ))}
                  </>
                ) : (
                  <Text size={13} color={colors.muted} align={layout.textAlign}>
                    {t('noAnswer')}
                  </Text>
                )}
              </Card>
            </View>
          ))
        )}
        {turns.length > 0 ? (
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
            {suggestions.slice(0, 3).map((item) => (
              <Chip key={item.text} label={item.text} onPress={() => ask(item.text)} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.composer, { flexDirection: layout.row, marginBottom: keyboard }]}>
        <View style={{ flex: 1 }}>
          <Field
            placeholder={t('askPlaceholder')}
            value={question}
            onChangeText={setQuestion}
            onSubmitEditing={() => ask(question)}
            returnKeyType="send"
          />
        </View>
        <Pressable onPress={() => ask(question)} style={styles.sendBtn} accessibilityRole="button" accessibilityLabel={t('send')}>
          <Icon name="arrow-up" size={20} color={colors.onPrimary} />
        </Pressable>
      </View>
    </SubPage>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  suggestion: {
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  question: {
    backgroundColor: colors.primaryButton,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    maxWidth: '85%',
  },
  answerRow: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  composer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.lg,
    gap: spacing.sm,
    backgroundColor: colors.canvas,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
