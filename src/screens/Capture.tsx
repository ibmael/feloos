import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, Pressable, StyleSheet, View } from 'react-native';
import Constants from 'expo-constants';
import { Icon } from '../components/Icon';
import { colors, spacing, themedStyles } from '../theme';
import { Button, Card, Chip, Field, Text, useLayout } from '../components/ui';
import { TxnRow } from '../components/TxnRow';
import { useStore } from '../store';
import { parseBankMessage, type ParsedMessage } from '../lib/parseBankMessage';
import { SubPage } from '../components/SubPage';
import type { Nav } from '../nav';
import { withExternalIntent } from '../lib/externalIntent';

export function Capture({ nav }: { nav: Nav }) {
  const { state, t, money, actions } = useStore();
  const layout = useLayout();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ParsedMessage | null>(null);
  const [tried, setTried] = useState(false);
  const smsAvailable = Constants.expoConfig?.extra?.bankSms === true;
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [smsBlocked, setSmsBlocked] = useState(false);
  const [permission, setPermission] = useState(() => actions.captureStatus());

  const { syncCaptures, captureStatus } = actions;
  const refresh = useCallback(() => {
    syncCaptures();
    setPermission(captureStatus());
    if (smsAvailable && Platform.OS === 'android') void PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS).then(setSmsEnabled).catch(() => {});
  }, [syncCaptures, captureStatus, smsAvailable]);

  useEffect(() => {
    refresh();
    const subscription = AppState.addEventListener('change', (next) => { if (next === 'active') refresh(); });
    const timer = setInterval(() => { if (Platform.OS === 'android' && AppState.currentState === 'active') syncCaptures(); }, 3000);
    return () => { subscription.remove(); clearInterval(timer); };
  }, [refresh, syncCaptures]);

  const requestSms = async () => {
    if (!smsAvailable || Platform.OS !== 'android') return;
    if (smsBlocked) {
      void withExternalIntent(() => Linking.openSettings()).catch(() => {});
      return;
    }
    try {
      const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECEIVE_SMS);
      setSmsEnabled(result === PermissionsAndroid.RESULTS.GRANTED);
      setSmsBlocked(result !== PermissionsAndroid.RESULTS.GRANTED);
    } catch {
      setSmsBlocked(true);
    }
  };
  const pending = state.captures;
  const capturedHistory = state.txns.filter((txn) => txn.source === 'sms' || txn.source === 'notification');

  const read = (value?: string) => {
    const source = value ?? text;
    const result = parseBankMessage(source);
    setParsed(result);
    setTried(true);
    if (result) actions.showToast({ tone: 'done', title: t('captureFound'), body: `${result.amount} ${result.currency ?? ''}` });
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
    <SubPage
      id="capture"
      title={t('captureTitle')}
      onBack={nav.back}
      hero={
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
            <Icon name={permission.enabled ? 'bell-check-outline' : 'bell-outline'} weight="duotone" size={34} color={colors.onBrand} />
            <Text weight="bold" size={20} color={colors.onBrand} style={{ flex: 1 }} align={layout.textAlign}>
              {permission.enabled ? t('capturePermOn') : t('capturePermOff')}
            </Text>
          </View>
          <Text size={13} color={colors.onBrandMuted} align={layout.textAlign}>
            {permission.available ? t('capturePermBody') : t('capturePermUnavailable')}
          </Text>
          {!permission.enabled && permission.available ? (
            <Button variant="onBrand" label={t('capturePermCta')} icon="cog-outline" onPress={() => { actions.openCaptureSettings(); }} />
          ) : null}
        </View>
      }
    >
      {smsAvailable ? (
        <Card style={{ marginTop: spacing.md, gap: spacing.sm }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
            <Icon name="message-text-outline" size={18} color={smsEnabled ? colors.positive : colors.primary} />
            <Text weight="semibold" size={13} align={layout.textAlign} style={{ flex: 1 }}>{t(smsEnabled ? 'captureSmsOn' : 'captureSmsOff')}</Text>
          </View>
          <Text size={12} color={colors.inkSoft} align={layout.textAlign}>{t('captureSmsBody')}</Text>
          {!smsEnabled ? <Button label={t(smsBlocked ? 'captureSmsSettings' : 'captureSmsCta')} icon="message-text-outline" onPress={requestSms} /> : null}
          {smsBlocked && !smsEnabled ? <Text size={12} color={colors.muted} align={layout.textAlign}>{t('captureSmsBlocked')}</Text> : null}
        </Card>
      ) : null}

      {pending.length ? (
        <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
            <Icon name="radar" size={18} color={colors.primary} />
            <Text weight="semibold" size={14} style={{ flex: 1 }} align={layout.textAlign}>
              {t('capturePendingTitle')}
            </Text>
            <Pressable onPress={refresh} hitSlop={14} accessibilityRole="button" accessibilityLabel={t('refresh')}>
              <Icon name="refresh" size={18} color={colors.muted} />
            </Pressable>
          </View>
          {pending.map((item) => (
            <View key={item.id} style={[styles.captureRow, { flexDirection: layout.row, borderColor: colors.border }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text weight="bold" size={17} align={layout.textAlign}>
                  {item.kind === 'income' ? '+' : '−'}{money(item.amount, item.currency)}
                </Text>
                <Text size={12} color={colors.inkSoft} align={layout.textAlign} numberOfLines={1}>
                  {item.merchant ?? t(`cat.${item.category}`)}
                </Text>
                <Text size={12} color={colors.faint} align={layout.textAlign}>
                  {item.source} · {t(item.channel === 'sms' ? 'captureSmsLabel' : 'capturePushLabel')}
                  {item.card ? ` · ••${item.card}` : ''}
                </Text>
              </View>
              <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('captureDiscard')} hitSlop={5} onPress={() => actions.ignoreCapture(item.id)} style={[styles.iconBtn, { borderColor: colors.border }]}>
                  <Icon name="close" size={17} color={colors.muted} />
                </Pressable>
                <Pressable
                  accessibilityRole="button" accessibilityLabel={t('captureReview')} hitSlop={5}
                  onPress={() => nav.go('capture-review', item.id)}
                  style={[styles.iconBtn, { borderColor: colors.primary, backgroundColor: colors.primaryButton }]}
                >
                  <Icon name="pencil-outline" size={17} color={colors.onPrimary} />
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

      {capturedHistory.length ? (
        <Card padded={false} style={{ marginTop: spacing.md, paddingVertical: spacing.sm }}>
          <Text weight="semibold" size={16} align={layout.textAlign} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>{t('captureHistory')}</Text>
          {capturedHistory.map((txn) => (
            <TxnRow key={txn.id} txn={txn} onPress={() => nav.go('edit-txn', txn.id)} />
          ))}
        </Card>
      ) : null}

      <Card style={{ marginTop: spacing.md, gap: spacing.md }}>
        <Text weight="semibold" size={16} align={layout.textAlign}>
          {t('capturePaste')}
        </Text>
        <Field
          multiline
          value={text}
          onChangeText={(value) => {
            setText(value);
            setTried(false);
            setParsed(null);
          }}
          placeholder={t('capturePlaceholder')}
          style={{ minHeight: 120, fontSize: 14 }}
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
            <Icon name="check-decagram-outline" size={18} color={colors.positive} />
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

      <Card style={{ marginTop: spacing.md, gap: spacing.sm, backgroundColor: colors.primaryFaint, borderColor: colors.primaryFaint }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
          <Icon name="information-outline" size={18} color={colors.primary} />
          <Text weight="semibold" size={13} color={colors.primary}>
            {t('captureHow')}
          </Text>
        </View>
        <Text size={12} color={colors.inkSoft} align={layout.textAlign}>
          {t('captureHowBody')}
        </Text>
        <View style={{ flexDirection: layout.row, gap: spacing.sm, flexWrap: 'wrap' }}>
          <Chip label="EGP" />
          <Chip label="SAR" />
          <Chip label="AED" />
          <Chip label="EUR" />
        </View>
      </Card>
    </SubPage>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  captureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },

}));
