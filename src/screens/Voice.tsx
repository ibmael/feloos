import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, spacing, themedStyles } from '../theme';
import { Button, Card, CategoryBadge, Chip, Field, IconButton, Screen, Text, useLayout } from '../components/ui';
import { PopIn } from '../components/motion';
import { Rosette } from '../components/Rosette';
import { categoryColor, categoryIcon } from '../lib/categories';
import { dayLabel, isoDate } from '../lib/dates';
import { formatMoney } from '../lib/money';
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
  const { state, t, lang, actions } = useStore();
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
  const currency = parsed?.currency ?? state.settings.currency;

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
      date: parsed.date,
      source: 'voice',
    });
    nav.back();
  };

  return (
    <Screen
      bleed
      contentStyle={{ paddingTop: spacing.xl, gap: spacing.lg }}
      hero={
        <View style={styles.hero}>
          <Rosette id="voice" size={420} style={[{ top: -70 }, layout.isRTL ? { left: -160 } : { right: -160 }]} />
          <View style={[styles.header, { flexDirection: layout.row }]}>
            <IconButton icon="close" accessibilityLabel={t('close')} onPress={nav.back} color={colors.onBrand} background={colors.onBrandSoft} />
            <Text weight="bold" size={19} color={colors.onBrand} align="center" style={{ flex: 1 }} accessibilityRole="header">{t('voiceTitle')}</Text>
            <View style={{ width: 48 }} />
          </View>
          <View style={styles.micWrap}>
            {[0, 1, 2].map((ring) => (
              <Animated.View
                key={ring}
                pointerEvents="none"
                style={[
                  styles.ripple,
                  {
                    opacity: ripple.interpolate({ inputRange: [0, 1], outputRange: [0, 0.34 - ring * 0.08] }),
                    transform: [{ scale: ripple.interpolate({ inputRange: [0, 1], outputRange: [1 + ring * 0.06, 1.35 + ring * 0.28] }) }],
                  },
                ]}
              />
            ))}
            <Pressable onPress={start} style={styles.mic} accessibilityRole="button" accessibilityLabel={listening ? t('voiceStop') : t('voiceTap')}>
              <Icon name={listening ? 'stop' : 'microphone'} weight="duotone" size={52} color={colors.white} />
            </Pressable>
          </View>
          {/* What it heard, as it hears it. Until then, what to do. */}
          <Text weight="bold" size={text.trim() ? 24 : 18} color={colors.onBrand} align="center" numberOfLines={3}>
            {text.trim() || t(listening ? 'voiceListening' : 'voiceTap')}
          </Text>
        </View>
      }
    >
      {notice || !supported ? <Text size={13} color={colors.warn} align="center">{notice ?? t('voiceUnsupported')}</Text> : null}

      {parsed ? (
        <PopIn key={parsed.category} from={0.96}>
          <Card style={{ gap: spacing.lg }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
              <CategoryBadge icon={categoryIcon(parsed.category)} color={categoryColor(parsed.category)} size={52} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text weight="bold" size={26} align={layout.textAlign} color={parsed.kind === 'income' ? colors.positive : colors.ink}>
                  {parsed.amount ? formatMoney(parsed.amount, currency, lang) : t('typeAmount')}
                </Text>
                <Text size={13} color={colors.muted} align={layout.textAlign}>
                  {[t(`cat.${parsed.category}` as 'cat.food'), parsed.merchant, dayLabel(parsed.date ?? isoDate(new Date()), lang), account?.name].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
            <Button label={t('voiceAdd')} icon="plus" onPress={add} disabled={!parsed.amount} />
          </Card>
        </PopIn>
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Text size={14} color={colors.muted} align={layout.textAlign}>{t('voiceTry')}</Text>
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
            {(['voiceExample1', 'voiceExample2', 'voiceExample3'] as const).map((key) => <Chip key={key} label={t(key)} onPress={() => { Keyboard.dismiss(); setText(t(key)); }} />)}
          </View>
        </View>
      )}

      <Field label={t('voiceTypeInstead')} placeholder={t('quickEntryHint')} value={text} onChangeText={setText} />
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  hero: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, backgroundColor: colors.brand, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden', gap: spacing.xl },
  header: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  micWrap: { alignItems: 'center', justifyContent: 'center', height: 150 },
  ripple: { position: 'absolute', width: 132, height: 132, borderRadius: 66, backgroundColor: colors.coin },
  mic: { width: 108, height: 108, borderRadius: 54, backgroundColor: colors.coin, alignItems: 'center', justifyContent: 'center' },
}));
