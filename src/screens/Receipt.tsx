import React, { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';
import { Button, Card, Field, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { ocrAvailable, readReceiptText } from '../lib/ocr';
import { parseReceiptText, SAMPLE_RECEIPT_AR, SAMPLE_RECEIPT_EN, type ReceiptDraft } from '../lib/receipt';
import { SPEND_CATEGORIES, categoryColor, categoryIcon, categoryTint, type CategoryId } from '../lib/categories';
import { CURRENCIES } from '../lib/money';
import { isoDate } from '../lib/dates';
import type { Nav } from '../nav';

type Phase = 'idle' | 'scanning' | 'review';

export function Receipt({ nav }: { nav: Nav }) {
  const { state, t, lang, actions } = useStore();
  const layout = useLayout();
  const [phase, setPhase] = useState<Phase>('idle');
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState(isoDate(new Date()));
  const [category, setCategory] = useState<CategoryId>('other');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [rawOpen, setRawOpen] = useState(false);

  const available = ocrAvailable();
  const account = state.accounts.find((a) => a.id === accountId) ?? state.accounts[0];

  const applyDraft = (next: ReceiptDraft) => {
    setDraft(next);
    setAmount(next.total ? next.total.toFixed(2) : '');
    setMerchant(next.merchant ?? '');
    setDate(next.date ?? isoDate(new Date()));
    setCategory(next.category ?? 'other');
    setNotice(next.total === null ? t('receiptTotalMissing') : null);
    setPhase('review');
  };

  const scanUri = async (uri: string) => {
    setPhase('scanning');
    setNotice(null);
    const outcome = await readReceiptText(uri);
    if (!outcome.ok) {
      setDraft({ total: null, merchant: null, date: null, currency: null, category: null, hasArabic: false, lines: [] });
      setPhase('review');
      setNotice(t(outcome.reason === 'unavailable' ? 'receiptOcrUnavailable' : 'receiptScanFailed'));
      return;
    }
    applyDraft(parseReceiptText(outcome.text));
  };

  const pick = async (from: 'camera' | 'library') => {
    try {
      const permission =
        from === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNotice(t('receiptPermission'));
        return;
      }
      const result =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ quality: 0.8 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (result.canceled || !result.assets?.length) return;
      await scanUri(result.assets[0].uri);
    } catch {
      setNotice(t('receiptScanFailed'));
    }
  };

  const demo = () => {
    let text = lang === 'ar' ? SAMPLE_RECEIPT_AR : SAMPLE_RECEIPT_EN;
    if (Platform.OS === 'web') {
      // Browser demo only: lets a test drive any receipt text through the parser,
      // since ML Kit cannot run in a browser.
      try {
        const custom = (globalThis as { localStorage?: Storage }).localStorage?.getItem('feloos.demoReceipt');
        if (custom) text = custom;
      } catch {
        // ignore storage errors
      }
    }
    applyDraft(parseReceiptText(text));
  };

  const save = () => {
    const value = Number(amount.replace(',', '.'));
    if (!value || !account) return;
    actions.addTxn({
      amount: value,
      currency: account.currency,
      kind: 'expense',
      category,
      accountId: account.id,
      note: merchant,
      merchant: merchant || undefined,
      date,
      source: 'receipt',
    });
    nav.back();
  };

  const header = (
    <View style={[styles.header, { flexDirection: layout.row }]}>
      <Pressable onPress={nav.back} style={styles.closeBtn} hitSlop={8}>
        <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
      </Pressable>
      <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
        {t('receiptTitle')}
      </Text>
      <View style={{ width: 36 }} />
    </View>
  );

  if (phase === 'scanning') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {header}
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text size={14} color={colors.muted} align="center">
            {t('receiptScanning')}
          </Text>
        </View>
      </View>
    );
  }

  if (phase === 'idle') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {header}
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
          <Card style={{ gap: spacing.md, alignItems: 'center', paddingVertical: spacing.xxl }}>
            <View style={styles.heroIcon}>
              <MaterialCommunityIcons name="receipt-text-outline" size={26} color={colors.primary} />
            </View>
            <Text weight="bold" size={17} align="center">
              {t('receiptHeadline')}
            </Text>
            <Text size={13} color={colors.muted} align="center">
              {t('receiptSub')}
            </Text>
          </Card>

          <View style={{ gap: spacing.sm }}>
            <Button label={t('receiptCamera')} icon="camera-outline" onPress={() => pick('camera')} />
            <Button
              label={t('receiptGallery')}
              icon="image-multiple-outline"
              variant="soft"
              onPress={() => pick('library')}
            />
          </View>

          {!available ? (
            <Card tone="muted" style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
                <MaterialCommunityIcons name="information-outline" size={18} color={colors.inkSoft} />
                <Text weight="semibold" size={13} style={{ flex: 1 }} align={layout.textAlign}>
                  {t('receiptUnavailableTitle')}
                </Text>
              </View>
              <Text size={12} color={colors.muted} align={layout.textAlign}>
                {t('receiptOcrUnavailable')}
              </Text>
              {Platform.OS === 'web' ? (
                <Button label={t('receiptTrySample')} variant="ghost" icon="flask-outline" onPress={demo} />
              ) : null}
            </Card>
          ) : (
            <Text size={12} color={colors.faint} align="center">
              {t('receiptOnDevice')}
            </Text>
          )}

          {notice ? (
            <Text size={12} color={colors.warn} align="center">
              {notice}
            </Text>
          ) : null}
        </ScrollView>
      </View>
    );
  }

  const totalMissing = !amount.trim();

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      {header}
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}>
        {notice ? (
          <Card style={{ backgroundColor: colors.warnSoft, borderColor: colors.warnSoft }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <MaterialCommunityIcons name="alert-outline" size={18} color={colors.warn} />
              <Text size={12} color={colors.warn} style={{ flex: 1 }} align={layout.textAlign}>
                {notice}
              </Text>
            </View>
          </Card>
        ) : (
          <Card style={{ backgroundColor: colors.positiveSoft, borderColor: colors.positiveSoft }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <MaterialCommunityIcons name="check-circle-outline" size={18} color={colors.positive} />
              <Text size={12} color={colors.positive} style={{ flex: 1 }} align={layout.textAlign}>
                {t('receiptReadOk')}
              </Text>
            </View>
          </Card>
        )}

        <Card style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            <Text size={13} weight="medium" color={colors.muted} align={layout.textAlign}>
              {t('receiptAmount')}
            </Text>
            <Field
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder={t('receiptAmountPlaceholder')}
              style={{ fontSize: 26, fontFamily: undefined }}
            />
            <Text size={11} color={colors.faint} align={layout.textAlign}>
              {account ? `${CURRENCIES[account.currency].code} · ${account.name}` : ''}
            </Text>
          </View>
          <Field label={t('receiptMerchant')} value={merchant} onChangeText={setMerchant} placeholder={t('receiptMerchantPlaceholder')} />
          <Field label={t('receiptDate')} value={date} onChangeText={setDate} placeholder="2026-12-12" />
        </Card>

        <View style={{ gap: spacing.sm }}>
          <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
            {t('pickCategory')}
          </Text>
          <View style={styles.grid}>
            {SPEND_CATEGORIES.map((cat) => {
              const active = cat.id === category;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setCategory(cat.id)}
                  style={[styles.gridItem, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                >
                  <View style={[styles.gridBadge, { backgroundColor: active ? colors.white : categoryTint(cat.id) }]}>
                    <MaterialCommunityIcons name={categoryIcon(cat.id) as never} size={16} color={categoryColor(cat.id)} />
                  </View>
                  <Text size={10} align="center" numberOfLines={2} color={active ? colors.primary : colors.inkSoft}>
                    {t(`cat.${cat.id}` as 'cat.food')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
            {t('account')}
          </Text>
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
            {state.accounts.map((acc) => {
              const active = acc.id === accountId;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setAccountId(acc.id)}
                  style={[styles.accountChip, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                >
                  <View style={[styles.dot, { backgroundColor: acc.color }]} />
                  <Text size={12} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                    {acc.name} · {acc.currency}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {draft?.lines.length ? (
          <Pressable onPress={() => setRawOpen((open) => !open)} style={styles.rawToggle}>
            <MaterialCommunityIcons name={rawOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
            <Text size={12} color={colors.muted} weight="medium">
              {t('receiptRawText')}
            </Text>
          </Pressable>
        ) : null}
        {rawOpen && draft?.lines.length ? (
          <Card tone="muted" style={{ gap: 2 }}>
            {draft.lines.slice(0, 14).map((line, index) => (
              <Text key={`${index}-${line}`} size={11} color={colors.inkSoft}>
                {line}
              </Text>
            ))}
          </Card>
        ) : null}

        <View style={{ gap: spacing.sm }}>
          <Button label={t('save')} icon="check" onPress={save} disabled={totalMissing || !account} />
          <Button label={t('receiptScanAgain')} variant="ghost" icon="camera-outline" onPress={() => setPhase('idle')} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  heroIcon: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: {
    width: '23%',
    aspectRatio: 1.05,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: 4,
  },
  gridBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rawToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center', paddingVertical: spacing.xs },
});
