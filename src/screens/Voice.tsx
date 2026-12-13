import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { Button, Card, Field, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { parseExpenseSentence } from '../lib/parseExpense';
import type { Nav } from '../nav';

type RecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

function createRecognition(): RecognitionLike | null {
  const scope = globalThis as unknown as {
    SpeechRecognition?: new () => RecognitionLike;
    webkitSpeechRecognition?: new () => RecognitionLike;
  };
  const Ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export function Voice({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [supported, setSupported] = useState(true);
  const recognition = useRef<RecognitionLike | null>(null);

  const parsed = text.trim() ? parseExpenseSentence(text) : null;
  const account = state.accounts[0];

  useEffect(() => {
    setSupported(Boolean(createRecognition()));
    return () => {
      try {
        recognition.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const start = () => {
    const engine = recognition.current ?? createRecognition();
    if (!engine) {
      setSupported(false);
      return;
    }
    recognition.current = engine;
    engine.lang = lang === 'ar' ? 'ar-EG' : 'en-US';
    engine.continuous = false;
    engine.interimResults = false;
    engine.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? '';
      setText(transcript);
    };
    engine.onerror = () => setListening(false);
    engine.onend = () => setListening(false);
    try {
      engine.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const add = () => {
    if (!parsed?.amount || !account) return;
    actions.addTxn({
      amount: parsed.amount,
      currency: parsed.currency ?? account.currency,
      kind: parsed.kind,
      category: parsed.category,
      accountId: account.id,
      note: parsed.note ?? '',
      merchant: parsed.merchant,
      source: 'voice',
    });
    nav.back();
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { flexDirection: layout.row }]}>
        <Pressable onPress={nav.back} style={styles.close} hitSlop={8}>
          <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
        </Pressable>
        <Text weight="semibold" size={16}>
          {t('voiceTitle')}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <View style={{ padding: spacing.xl, gap: spacing.xl, alignItems: 'center' }}>
        <Text size={14} color={colors.muted} align="center">
          {t('voiceHint')}
        </Text>

        <Pressable onPress={start} style={[styles.mic, listening && { backgroundColor: colors.danger }]}>
          <MaterialCommunityIcons name="microphone" size={40} color={colors.white} />
        </Pressable>
        <Text size={13} weight="medium" color={listening ? colors.danger : colors.inkSoft}>
          {listening ? t('voiceListening') : t('voiceTap')}
        </Text>

        {!supported ? (
          <Text size={12} color={colors.warn} align="center">
            {t('voiceUnsupported')}
          </Text>
        ) : null}

        <View style={{ width: '100%', gap: spacing.md }}>
          <Field
            label={t('voiceTypeInstead')}
            placeholder={t('quickEntryHint')}
            value={text}
            onChangeText={setText}
          />
        </View>

        {parsed ? (
          <Card style={{ width: '100%', gap: spacing.md }}>
            <Text size={12} color={colors.muted} align={layout.textAlign}>
              {t('voiceHeard')}
            </Text>
            <Text weight="bold" size={26} align={layout.textAlign}>
              {parsed.amount ? money(parsed.amount, parsed.currency ?? account?.currency) : '—'}
            </Text>
            <View style={{ flexDirection: layout.row, gap: spacing.sm, flexWrap: 'wrap' }}>
              <View style={styles.tag}>
                <Text size={11} weight="medium" color={colors.primary}>
                  {t(`cat.${parsed.category}` as 'cat.food')}
                </Text>
              </View>
              {parsed.merchant ? (
                <View style={styles.tag}>
                  <Text size={11} weight="medium" color={colors.primary}>
                    {parsed.merchant}
                  </Text>
                </View>
              ) : null}
              <View style={styles.tag}>
                <Text size={11} weight="medium" color={colors.primary}>
                  {account?.name}
                </Text>
              </View>
            </View>
            <Button label={t('voiceAdd')} icon="plus" onPress={add} disabled={!parsed.amount} />
          </Card>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  mic: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: { backgroundColor: colors.primaryFaint, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill },
});
