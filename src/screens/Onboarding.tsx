import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing, themedStyles } from '../theme';
import { Button, Card, CountryBadge, Field, Text, useLayout } from '../components/ui';
import { BrandMark } from '../components/BrandMark';
import { FadeIn } from '../components/motion';
import { useStore } from '../store';
import { CURRENCIES, COUNTRIES, currencyForCountry, type CountryCode, type CurrencyCode } from '../lib/money';
import type { Lang } from '../i18n';

const MIN_BOTTOM_INSET = 40;

export function Onboarding() {
  const { t, lang, actions, state } = useStore();
  const layout = useLayout();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState<CountryCode>(state.settings.country);
  const [name, setName] = useState('');

  const totalSteps = 4;

  const chooseLanguage = (next: Lang) => {
    actions.setLang(next);
  };

  const finish = () => {
    actions.completeOnboarding({
      name,
      lang,
      country,
      currency: currencyForCountry(country),
    });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scroll,
          { paddingTop: spacing.lg + insets.top, paddingBottom: spacing.lg + Math.max(insets.bottom, MIN_BOTTOM_INSET) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.progressRow}>
          {Array.from({ length: totalSteps }).map((_, index) => (
            <View
              key={index}
              style={[styles.progressDot, { backgroundColor: index <= step ? colors.primary : colors.border, flex: 1 }]}
            />
          ))}
        </View>

        <View style={styles.top}>
        <FadeIn key={step} offset={14} style={styles.body}>
        {step === 0 ? (
          <View style={{ gap: spacing.lg }}>
            <View style={styles.logo}>
              <BrandMark size={56} />
            </View>
            <View style={{ gap: spacing.sm }}>
              <Text weight="bold" size={26} align={layout.textAlign} style={{ lineHeight: 34 }}>
                {t('obWelcome')}
              </Text>
              <Text size={15} color={colors.muted} align={layout.textAlign}>
                {t('obWelcomeSub')}
              </Text>
            </View>
            <View style={{ gap: spacing.sm }}>
              <Text weight="semibold" size={15} align={layout.textAlign}>
                {t('obLangTitle')}
              </Text>
              <View style={{ flexDirection: layout.row, gap: spacing.md }}>
                <Pressable
                  onPress={() => chooseLanguage('en')}
                  style={[styles.langCard, lang === 'en' && styles.langCardActive]}
                >
                  <Text weight="bold" size={20}>
                    English
                  </Text>
                  <Text size={12} color={colors.muted}>
                    English
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => chooseLanguage('ar')}
                  style={[styles.langCard, lang === 'ar' && styles.langCardActive]}
                >
                  <Text weight="bold" size={20}>
                    العربية
                  </Text>
                  <Text size={12} color={colors.muted}>
                    Arabic
                  </Text>
                </Pressable>
              </View>
              <Text size={12} color={colors.faint} align={layout.textAlign}>
                {t('obLangSub')}
              </Text>
            </View>
          </View>
        ) : null}

        {step === 1 ? (
          <View style={{ gap: spacing.lg }}>
            <View style={{ gap: 4 }}>
              <Text weight="bold" size={24} align={layout.textAlign}>
                {t('obCountryTitle')}
              </Text>
              <Text size={14} color={colors.muted} align={layout.textAlign}>
                {t('obCountrySub')}
              </Text>
            </View>
            <View style={{ gap: spacing.md }}>
              {COUNTRIES.map((code) => {
                const meta = CURRENCIES[CURRENCIES[Object.keys(CURRENCIES).find((c) => CURRENCIES[c as CurrencyCode].country === code) as CurrencyCode].code];
                const active = country === code;
                return (
                  <Pressable key={code} onPress={() => setCountry(code)}>
                    <Card style={active ? { borderColor: colors.primary, backgroundColor: colors.primaryFaint } : undefined}>
                      <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                        <CountryBadge code={meta.country} size={22} />
                        <View style={{ flex: 1 }}>
                          <Text weight="semibold" size={15} align={layout.textAlign}>
                            {t(`country.${code}` as 'country.EG')}
                          </Text>
                          <Text size={12} color={colors.muted} align={layout.textAlign}>
                            {lang === 'ar' ? meta.ar : meta.en} · {meta.code}
                          </Text>
                        </View>
                        {active ? <MaterialCommunityIcons name="check-circle" size={20} color={colors.primary} /> : null}
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <View style={{ gap: spacing.lg }}>
            <View style={{ gap: 4 }}>
              <Text weight="bold" size={24} align={layout.textAlign}>
                {t('obNameTitle')}
              </Text>
              <Text size={14} color={colors.muted} align={layout.textAlign}>
                {t('obNameSub')}
              </Text>
            </View>
            <Field
              label={t('obNameTitle')}
              placeholder={t('obNamePlaceholder')}
              value={name}
              onChangeText={setName}
              autoFocus
              returnKeyType="done"
            />
            <Card style={{ backgroundColor: colors.primaryFaint }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <MaterialCommunityIcons name="shield-check-outline" size={22} color={colors.primary} />
                <Text size={13} color={colors.inkSoft} align={layout.textAlign} style={{ flex: 1 }}>
                  {t('dataLocalBody')}
                </Text>
              </View>
            </Card>
          </View>
        ) : null}

        {step === 3 ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ gap: 4 }}>
              <Text weight="bold" size={24} align={layout.textAlign}>
                {t('obReady')}
              </Text>
              <Text size={14} color={colors.muted} align={layout.textAlign}>
                {t('obReadySub')}
              </Text>
            </View>
            <View style={{ gap: spacing.sm }}>
              {[
                { icon: 'microphone-outline' as const, label: t('voiceEntry') },
                { icon: 'chart-donut' as const, label: t('tabReports') },
                { icon: 'target' as const, label: t('goalsTitle') },
              ].map((item) => (
                <View key={item.label} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                  <View style={styles.bullet}>
                    <MaterialCommunityIcons name={item.icon} size={16} color={colors.primary} />
                  </View>
                  <Text size={14} color={colors.inkSoft}>
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        </FadeIn>
        </View>

          <View style={[styles.actions, { flexDirection: layout.row }]}>
            {step > 0 ? (
              <Button label={t('back')} variant="ghost" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />
            ) : null}
            <Button
              label={step === 3 ? t('obReady') : t('next')}
              onPress={() => (step === 3 ? finish() : setStep(step + 1))}
              style={{ flex: 2 }}
              icon={step === 3 ? 'arrow-right' : undefined}
            />
          </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingHorizontal: spacing.lg, gap: spacing.md, flexGrow: 1 },
  progressRow: { flexDirection: 'row', gap: 6 },
  progressDot: { height: 4, borderRadius: 2 },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  langCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
    gap: 2,
    alignItems: 'center',
  },
  langCardActive: { borderColor: colors.primary, backgroundColor: colors.primaryFaint },
  bullet: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: { flex: 1, minHeight: 0 },
  top: { flex: 1, justifyContent: 'center', gap: spacing.md },
  body: { gap: spacing.lg },
  actions: {
    gap: spacing.md,
    paddingTop: spacing.md,
  },
}));
