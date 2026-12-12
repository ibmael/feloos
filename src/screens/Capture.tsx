import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, type as typeScale, themedStyles } from '../theme';
import { Button, Card, Chip, Header, Screen, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { parseBankMessage, type ParsedMessage } from '../lib/parseBankMessage';
import { CURRENCIES } from '../lib/money';
import type { Nav } from '../nav';

export function Capture({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedMessage | null>(null);
  const [tried, setTried] = useState(false);
  const [permission, setPermission] = useState(() => actions.captureStatus());

  const refresh = useCallback(() => {
    actions.syncCaptures();
    setPermission(actions.captureStatus());
  }, [actions]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const pending = state.captures.filter((item) => item.status === 'pending');
  const done = state.captures.filter((item) => item.status !== 'pending').slice(0, 3);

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

      <Card style={{ gap: spacing.md, backgroundColor: permission.enabled ? colors.positiveSoft : colors.primaryFaint, borderColor: permission.enabled ? colors.positiveSoft : colors.primaryFaint }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <MaterialCommunityIcons
            name={permission.enabled ? 'bell-check-outline' : 'bell-outline'}
            size={18}
            color={permission.enabled ? colors.positive : colors.primary}
          />
          <Text weight="semibold" size={13} color={permission.enabled ? colors.positive : colors.primary} style={{ flex: 1 }} align={layout.textAlign}>
            {permission.enabled ? t('capturePermOn') : t('capturePermOff')}
          </Text>
        </View>
        <Text size={12} color={colors.inkSoft} align={layout.textAlign}>
          {t('capturePermBody')}
        </Text>
        {!permission.enabled && permission.available ? (
          <Button label={t('capturePermCta')} icon="cog-outline" onPress={() => { actions.openCaptureSettings(); }} />
        ) : null}
        {!permission.available ? (
          <Text size={11} color={colors.faint} align={layout.textAlign}>
            {t('capturePermUnavailable')}
          </Text>
        ) : null}
      </Card>

      {pending.length ? (
        <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
            <MaterialCommunityIcons name="radar" size={18} color={colors.primary} />
            <Text weight="semibold" size={14} style={{ flex: 1 }} align={layout.textAlign}>
              {t('capturePendingTitle')}
            </Text>
            <Pressable onPress={refresh} hitSlop={8}>
              <MaterialCommunityIcons name="refresh" size={18} color={colors.muted} />
            </Pressable>
          </View>
          {pending.map((item) => (
            <View key={item.id} style={[styles.captureRow, { borderColor: colors.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text weight="bold" size={17} align={layout.textAlign}>
                  {money(item.amount, item.currency ?? state.settings.currency)}
                </Text>
                <Text size={12} color={colors.inkSoft} align={layout.textAlign} numberOfLines={1}>
                  {item.merchant ?? t('captureNoMerchant')}
                </Text>
                <Text size={11} color={colors.faint} align={layout.textAlign}>
                  {item.source}
                  {item.card ? ` · ••${item.card}` : ''}
                  {item.confidence === 'medium' ? ` · ${t('captureLowConfidence')}` : ''}
                </Text>
              </View>
              <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
                <Pressable onPress={() => actions.ignoreCapture(item.id)} style={[styles.iconBtn, { borderColor: colors.border }]}>
                  <MaterialCommunityIcons name="close" size={17} color={colors.muted} />
                </Pressable>
                <Pressable
                  onPress={() => { actions.acceptCapture(item.id); actions.showToast({ tone: 'info', title: t('captureAddedToast') }); }}
                  style={[styles.iconBtn, { borderColor: colors.primary, backgroundColor: colors.primary }]}
                >
                  <MaterialCommunityIcons name="check" size={17} color={colors.white} />
                </Pressable>
              </View>
            </View>
          ))}
        </Card>
      ) : (
        <Card tone="muted" style={{ marginTop: spacing.md, gap: 4 }}>
          <Text size={12} color={colors.muted} align={layout.textAlign}>
            {t('captureEmpty')}
          </Text>
        </Card>
      )}

      <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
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

const styles = themedStyles(() => StyleSheet.create({
  captureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  iconBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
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
}));
