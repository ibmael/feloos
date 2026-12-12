import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, shadow, spacing } from '../theme';
import { Button, Card, CountryBadge, Field, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { CURRENCIES, COUNTRIES, currencyForCountry, type CountryCode, type CurrencyCode } from '../lib/money';
import type { Lang } from '../i18n';

export function Onboarding() {
  const { t, lang, actions, state } = useStore();
  const layout = useLayout();
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState<CountryCode>(state.settings.country);
  const [name, setName] = useState('');
  const [sample, setSample] = useState(true);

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
      sample,
    });
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.progressRow}>
          {Array.from({ length: totalSteps }).map((_, index) => (
            <View
              key={index}
              style={[styles.progressDot, { backgroundColor: index <= step ? colors.primary : colors.border, flex: 1 }]}
            />
          ))}
        </View>

        {step === 0 ? (
          <View style={{ gap: spacing.xl }}>
            <View style={styles.logo}>
              <MaterialCommunityIcons name="wallet" size={30} color={colors.white} />
            </View>
            <View style={{ gap: spacing.sm }}>
              <Text weight="bold" size={28} align={layout.textAlign} style={{ lineHeight: 38 }}>
                {t('obWelcome')}
              </Text>
              <Text size={15} color={colors.muted} align={layout.textAlign}>
                {t('obWelcomeSub')}
              </Text>
            </View>
            <View style={{ gap: spacing.md }}>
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
          <View style={{ gap: spacing.lg }}>
            <View style={{ gap: 4 }}>
              <Text weight="bold" size={24} align={layout.textAlign}>
                {t('obReady')}
              </Text>
              <Text size={14} color={colors.muted} align={layout.textAlign}>
                {t('obReadySub')}
              </Text>
            </View>
            <Card>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="semibold" size={14} align={layout.textAlign}>
                    {t('obSample')}
                  </Text>
                  <Text size={12} color={colors.muted} align={layout.textAlign}>
                    {t('obSampleHint')}
                  </Text>
                </View>
                <Switch
                  value={sample}
                  onValueChange={setSample}
                  trackColor={{ false: colors.border, true: colors.primary }}
                  thumbColor={colors.white}
                />
              </View>
            </Card>
            <View style={{ gap: spacing.md }}>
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
      </ScrollView>

      <View style={[styles.footer, { flexDirection: layout.row }]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  scroll: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xl, flexGrow: 1 },
  progressRow: { flexDirection: 'row', gap: 6 },
  progressDot: { height: 4, borderRadius: 2 },
  logo: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  langCard: {
    flex: 1,
    padding: spacing.lg,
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
  footer: {
    padding: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.canvas,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
