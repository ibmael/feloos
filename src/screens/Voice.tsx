import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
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

/** Browser speech recognition, used only when the app runs in a browser. */
function createWebRecognition(): RecognitionLike | null {
  if (Platform.OS !== 'web') return null;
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

/** The phone's own speech recognition (Android SpeechRecognizer / iOS Speech). */
function loadNativeSpeech(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    return require('expo-speech-recognition');
  } catch {
    return null;
  }
}

export function Voice({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [level, setLevel] = useState(0);
  const ripple = useRef(new Animated.Value(0)).current;
  const recognition = useRef<RecognitionLike | null>(null);
  const nativeSubs = useRef<{ remove: () => void }[]>([]);

  const parsed = text.trim() ? parseExpenseSentence(text) : null;
  const account = state.accounts[0];

  useEffect(() => {
    const native = loadNativeSpeech();
    setSupported(Boolean(native) || Boolean(createWebRecognition()));
    return () => {
      try {
        recognition.current?.stop();
      } catch {
        // ignore
      }
      nativeSubs.current.forEach((sub) => sub.remove());
      nativeSubs.current = [];
    };
  }, []);

  useEffect(() => {
    const target = listening ? level : 0;
    Animated.timing(ripple, {
      toValue: target,
      duration: 140,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [level, listening, ripple]);

  const startNative = async (): Promise<boolean> => {
    const speech = loadNativeSpeech();
    if (!speech?.ExpoSpeechRecognitionModule) return false;
    const module = speech.ExpoSpeechRecognitionModule;
    try {
      if (typeof module.isRecognitionAvailable === 'function' && !module.isRecognitionAvailable()) {
        setNotice(t('voiceUnavailableDevice'));
        return true;
      }
      const permission = await module.requestPermissionsAsync();
      if (!permission?.granted) {
        setNotice(t('voicePermission'));
        return true;
      }
      nativeSubs.current.forEach((sub) => sub.remove());
      nativeSubs.current = [
        module.addListener('result', (event: { results?: { transcript?: string }[] }) => {
          const heard = event?.results?.[0]?.transcript ?? '';
          if (heard) setText(heard);
        }),
        module.addListener('volumechange', (event: { value?: number }) => {
          // Android reports roughly -2..10 dB; normalise and clamp.
          const raw = typeof event?.value === 'number' ? event.value : -2;
          const next = Math.max(0, Math.min(1, (raw + 2) / 12));
          setLevel(next);
        }),
        module.addListener('end', () => setListening(false)),
        module.addListener('error', (event: { error?: string }) => {
          setListening(false);
          setNotice(event?.error === 'no-speech' ? t('voiceNoSpeech') : t('voiceError'));
        }),
      ];
      module.start({
        lang: lang === 'ar' ? 'ar-EG' : 'en-US',
        interimResults: true,
        continuous: false,
        volumeChangeEventOptions: { enabled: true, intervalMillis: 120 },
      });
      setListening(true);
      setNotice(null);
      return true;
    } catch {
      setNotice(t('voiceError'));
      return true;
    }
  };

  const startWeb = (): boolean => {
    const engine = recognition.current ?? createWebRecognition();
    if (!engine) return false;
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
      setNotice(null);
      return true;
    } catch {
      setListening(false);
      return false;
    }
  };

  const start = async () => {
    if (listening) {
      try {
        loadNativeSpeech()?.ExpoSpeechRecognitionModule?.stop();
        recognition.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }
    if (await startNative()) return;
    if (startWeb()) return;
    setSupported(false);
    setNotice(t('voiceUnsupported'));
  };

  useEffect(() => {
    if (!listening) setLevel(0);
  }, [listening]);

  const add = () => {
    if (!parsed?.amount || !account) return;
    actions.addTxn({
      amount: parsed.amount,
      currency: parsed.currency ?? state.settings.currency,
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

        <View style={styles.micWrap}>
          {[0, 1, 2].map((ring) => (
            <Animated.View
              key={ring}
              pointerEvents="none"
              style={[
                styles.ripple,
                {
                  opacity: ripple.interpolate({ inputRange: [0, 1], outputRange: [0, 0.28 - ring * 0.07] }),
                  transform: [
                    {
                      scale: ripple.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1 + ring * 0.06, 1.35 + ring * 0.28],
                      }),
                    },
                  ],
                },
              ]}
            />
          ))}
          <Pressable
            onPress={start}
            style={[styles.mic, listening && { backgroundColor: colors.danger }]}
            accessibilityLabel={listening ? t('voiceStop') : t('voiceTap')}
          >
            <MaterialCommunityIcons name={listening ? 'stop' : 'microphone'} size={40} color={colors.white} />
          </Pressable>
        </View>
        <Text size={13} weight="medium" color={listening ? colors.danger : colors.inkSoft}>
          {listening ? t('voiceListening') : t('voiceTap')}
        </Text>

        {!supported ? (
          <Text size={12} color={colors.warn} align="center">
            {t('voiceUnsupported')}
          </Text>
        ) : null}

        {notice ? (
          <Text size={12} color={colors.warn} align="center">
            {notice}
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
              {parsed.amount ? money(parsed.amount, parsed.currency ?? state.settings.currency) : '—'}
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

const styles = themedStyles(() => StyleSheet.create({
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
  micWrap: { alignItems: 'center', justifyContent: 'center' },
  ripple: {
    position: 'absolute',
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: colors.primary,
  },
  mic: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tag: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
}));
