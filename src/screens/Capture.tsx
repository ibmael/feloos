import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, type as typeScale } from '../theme';
import { Button, Card, Chip, Header, Screen, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { parseBankMessage, SAMPLE_MESSAGES, type ParsedMessage } from '../lib/parseBankMessage';
import { CURRENCIES } from '../lib/money';
import type { Nav } from '../nav';

export function Capture({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedMessage | null>(null);
  const [tried, setTried] = useState(false);

  const read = (value?: string) => {
    const source = value ?? text;
    const result = parseBankMessage(source);
    setParsed(result);
    setTried(true);
    if (result) actions.showToast({ tone: 'info', title: t('captureFound'), body: `${result.amount} ${result.currency ?? ''}` });
  };

  const add = () => {
    if (!parsed) return;
    actions.addTxn({
      amount: parsed.amount,
      currency: parsed.currency ?? state.settings.currency,
      kind: parsed.kind,
      category: parsed.category,
      note: parsed.bank ? `${parsed.bank} · ${t('captureSource')}` : t('captureSource'),
      merchant: parsed.merchant,
      source: 'sms',
    });
    setText('');
    setParsed(null);
    setTried(false);
    nav.go('home');
  };

  return (
    <Screen>
      <Header title={t('captureTitle')} subtitle={t('captureSub')} onBack={nav.back} large />

      <Card style={{ gap: spacing.md }}>
        <Text weight="semibold" size={14} align={layout.textAlign}>
          {t('capturePaste')}
        </Text>
        <TextInput
          multiline
          value={text}
          onChangeText={(value) => {
            setText(value);
            setTried(false);
            setParsed(null);
          }}
          placeholder={t('capturePlaceholder')}
          placeholderTextColor={colors.faint}
          style={[
            styles.textarea,
            typeScale(lang, 'regular', 14),
            { textAlign: layout.textAlign },
          ]}
        />
        <Button label={t('captureParse')} icon="text-search" onPress={() => read()} />
      </Card>

      {tried && !parsed ? (
        <Card style={{ marginTop: spacing.md, backgroundColor: colors.warnSoft, borderColor: colors.warnSoft }}>
          <Text size={13} color={colors.warn} align={layout.textAlign}>
            {t('captureNotFound')}
          </Text>
        </Card>
      ) : null}

      {parsed ? (
        <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
            <MaterialCommunityIcons name="check-decagram-outline" size={18} color={colors.positive} />
            <Text weight="semibold" size={13} color={colors.positive}>
              {t('captureFound')}
            </Text>
          </View>
          <Text weight="bold" size={26}>
            {money(parsed.amount, parsed.currency ?? state.settings.currency)}
          </Text>
          <View style={{ gap: 6 }}>
            {[
              { label: t('category'), value: t(`cat.${parsed.category}` as 'cat.food') },
              { label: t('account'), value: parsed.bank ?? '—' },
              { label: t('note'), value: parsed.merchant ?? '—' },
            ].map((row) => (
              <View key={row.label} style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
                <Text size={12} color={colors.muted}>
                  {row.label}
                </Text>
                <Text size={12} weight="medium" color={colors.inkSoft}>
                  {row.value}
                </Text>
              </View>
            ))}
          </View>
          <Button label={t('captureAdd')} icon="plus" onPress={add} />
        </Card>
      ) : null}

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
          {t('captureSamples')}
        </Text>
        <View style={{ gap: spacing.sm }}>
          {SAMPLE_MESSAGES.slice(0, 4).map((sample, index) => (
            <Pressable
              key={index}
              onPress={() => {
                setText(sample);
                read(sample);
              }}
            >
              <Card padded={false} style={{ padding: spacing.md }}>
                <Text size={12} color={colors.inkSoft} align={layout.textAlign} numberOfLines={2}>
                  {sample}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      </View>

      <Card style={{ marginTop: spacing.xl, gap: spacing.sm, backgroundColor: colors.primaryFaint, borderColor: colors.primaryFaint }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <MaterialCommunityIcons name="information-outline" size={18} color={colors.primary} />
          <Text weight="semibold" size={13} color={colors.primary}>
            {t('captureHow')}
          </Text>
        </View>
        <Text size={12} color={colors.inkSoft} align={layout.textAlign}>
          {t('captureHowBody')}
        </Text>
        <View style={{ flexDirection: layout.row, gap: spacing.sm, flexWrap: 'wrap' }}>
          <Chip label="EGP" icon="flag-outline" />
          <Chip label="SAR" icon="flag-outline" />
          <Chip label="AED" icon="flag-outline" />
          <Chip label="EUR" icon="flag-outline" />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  textarea: {
    minHeight: 120,
    backgroundColor: colors.cardMuted,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.md,
    textAlignVertical: 'top',
    color: colors.ink,
  },
});
