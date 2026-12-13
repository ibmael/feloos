import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Card, Chip, Field, Header, Screen, Text, useLayout, useKeyboardHeight } from '../components/ui';
import { useStore } from '../store';
import { askData, type AskAnswer } from '../lib/askData';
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

  const suggestions = [t('q1'), t('q2'), t('q3'), t('q4'), t('q5')];

  const ask = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const answer = askData({ state, question: clean, lang, t, money });
    setTurns((prev) => [{ id: String(Date.now()), question: clean, answer }, ...prev]);
    setQuestion('');
  };

  return (
    <Screen scroll={false}>
      <Header title={t('askTitle')} subtitle={t('askSub')} onBack={nav.back} large />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 140, gap: spacing.md }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {turns.length === 0 ? (
          <Card style={{ gap: spacing.md, backgroundColor: colors.primaryFaint, borderColor: colors.primaryFaint }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <MaterialCommunityIcons name="message-text-outline" size={18} color={colors.primary} />
              <Text weight="semibold" size={14} color={colors.primary}>
                {t('tryAsking')}
              </Text>
            </View>
            <View style={{ gap: spacing.sm }}>
              {suggestions.map((item) => (
                <Pressable key={item} onPress={() => ask(item)} style={[styles.suggestion, { flexDirection: layout.row }]}>
                  <Text size={13} color={colors.inkSoft} align={layout.textAlign} style={{ flex: 1 }}>
                    {item}
                  </Text>
                  <MaterialCommunityIcons name={layout.isRTL ? 'arrow-left' : 'arrow-right'} size={16} color={colors.primary} />
                </Pressable>
              ))}
            </View>
          </Card>
        ) : (
          turns.map((turn) => (
            <View key={turn.id} style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: layout.row, justifyContent: layout.end }}>
                <View style={styles.question}>
                  <Text size={13} color={colors.white} align={layout.textAlign}>
                    {turn.question}
                  </Text>
                </View>
              </View>
              <Card style={{ gap: spacing.sm }}>
                {turn.answer ? (
                  <>
                    <Text size={14} weight="medium" align={layout.textAlign}>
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
                          <Text size={11} color={colors.faint}>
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
              <Chip key={item} label={item} onPress={() => ask(item)} />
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
        <Pressable onPress={() => ask(question)} style={styles.sendBtn}>
          <MaterialCommunityIcons name="arrow-up" size={20} color={colors.white} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  suggestion: {
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  question: {
    backgroundColor: colors.primary,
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
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
