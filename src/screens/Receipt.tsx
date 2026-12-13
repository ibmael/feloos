import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { withExternalIntent } from '../lib/externalIntent';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, Chip, Field, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { ocrAvailable, readReceiptText, type OcrAttempt, type OcrFailure } from '../lib/ocr';
import { explicitReceiptTotals, normalizeDigits, parseReceiptText, readReceiptAmount, type ReceiptDraft } from '../lib/receipt';
import { SPEND_CATEGORIES, categoryColor, categoryIcon, categoryTint, type CategoryId } from '../lib/categories';
import { CURRENCIES } from '../lib/money';
import { fromISO, isoDate } from '../lib/dates';
import type { Nav } from '../nav';

type Phase = 'intro' | 'camera' | 'scanning' | 'review';

const FAILURE_KEY: Record<OcrFailure, 'receiptOcrUnavailable' | 'receiptReasonModel' | 'receiptReasonImage' | 'receiptReasonTimeout' | 'receiptReasonNoText' | 'receiptReasonFailed'> = {
  unavailable: 'receiptOcrUnavailable',
  model: 'receiptReasonModel',
  image: 'receiptReasonImage',
  timeout: 'receiptReasonTimeout',
  'no-text': 'receiptReasonNoText',
  failed: 'receiptReasonFailed',
};

export function Receipt({ nav }: { nav: Nav }) {
  const { state, t, lang, actions } = useStore();
  const layout = useLayout();
  const [phase, setPhase] = useState<Phase>('intro');
  const [draft, setDraft] = useState<ReceiptDraft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ reason: OcrFailure; detail: string } | null>(null);
  const [engine, setEngine] = useState<OcrAttempt['engine'] | null>(null);
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [date, setDate] = useState('');
  const [category, setCategory] = useState<CategoryId>('other');
  const [accountId, setAccountId] = useState(state.accounts[0]?.id ?? '');
  const [rawOpen, setRawOpen] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const available = ocrAvailable();
  const account = state.accounts.find((a) => a.id === accountId) ?? state.accounts[0];

  const applyDraft = (next: ReceiptDraft, from: OcrAttempt['engine'] | null) => {
    setDraft(next);
    setEngine(from);
    setAmount(next.total ? next.total.toFixed(2) : '');
    setMerchant(next.merchant ?? '');
    setDate(next.date ?? '');
    setCategory(next.category ?? 'other');
    setNotice(next.total === null ? t('receiptTotalMissing') : null);
    setPhase('review');
  };

  const scanUri = async (uri: string) => {
    setPhase('scanning');
    setNotice(null);
    setAmount(''); setMerchant(''); setDate(''); setCategory('other'); setRawOpen(false);
    const outcome = await readReceiptText(uri, lang === 'ar' || ['EG', 'SA', 'AE'].includes(state.settings.country));
    if (!outcome.ok) {
      setDraft({ total: null, merchant: null, date: null, currency: null, category: null, hasArabic: false, lines: [] });
      setEngine(null);
      setFailure({ reason: outcome.reason, detail: outcome.detail });
      setPhase('review');
      setNotice(t(FAILURE_KEY[outcome.reason]));
      return;
    }
    setFailure(null);
    const parsed = outcome.attempts.map((attempt) => ({ attempt, draft: parseReceiptText(attempt.text) }));
    const primary = parsed.find((entry) => !entry.attempt.band && entry.attempt.engine === 'tesseract') ?? parsed[0];
    const explicit = new Set(parsed.flatMap((entry) => explicitReceiptTotals(entry.draft.lines)));
    const whole = parsed.find((entry) => !entry.attempt.band && entry.draft.total !== null);
    const total = explicit.size === 1 ? [...explicit][0] : explicit.size > 1 ? null : whole?.draft.total ?? null;
    const winner = total === null ? primary : parsed.find((entry) => explicitReceiptTotals(entry.draft.lines).includes(total)) ?? whole ?? primary;
    const suggested = [...new Set(parsed.flatMap(({ draft }) => draft.suggestedTotal !== undefined ? [draft.suggestedTotal] : []))];
    const next = { ...primary.draft, total, suggestedTotal: total === null && suggested.length === 1 ? suggested[0] : undefined,
      // A money-only crop must not supply merchant or date.
      currency: winner.draft.currency ?? primary.draft.currency,
      lines: [...new Set([...primary.draft.lines, ...(winner === primary ? [] : winner.draft.lines)])] };
    setRawOpen(total === null);
    applyDraft(next, winner.attempt.engine);
  };

  const openCamera = async () => {
    if (Platform.OS === 'web') {
      setPhase('camera');
      return;
    }
    const status = permission?.granted ? permission : await withExternalIntent(() => requestPermission());
    if (!status?.granted) {
      setNotice(t('receiptPermission'));
      return;
    }
    setPhase('camera');
  };

  const shoot = async () => {
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.8 });
      if (photo?.uri) await scanUri(photo.uri);
    } catch {
      setNotice(t('receiptScanFailed'));
      setPhase('intro');
    }
  };

  const pickFromLibrary = async () => {
    try {
      const result = await withExternalIntent(() => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 }));
      if (result.canceled || !result.assets?.length) return;
      await scanUri(result.assets[0].uri);
    } catch {
      setNotice(t('receiptScanFailed'));
    }
  };

  const value = readReceiptAmount(amount);
  const normalizedDate = normalizeDigits(date.trim());
  const dateValid = !normalizedDate || (/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate) && isoDate(fromISO(normalizedDate)) === normalizedDate);
  const save = () => {
    if (value === null || !account || !dateValid) return;
    actions.addTxn({
      amount: value,
      currency: state.settings.currency,
      kind: 'expense',
      category,
      accountId: account.id,
      note: merchant,
      merchant: merchant || undefined,
      date: normalizedDate || isoDate(new Date()),
      source: 'receipt',
    });
    nav.back();
  };

  const closeButton = (
    <Pressable onPress={phase === 'review' || phase === 'intro' ? nav.back : () => setPhase('intro')} style={styles.closeBtn} hitSlop={8}>
      <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
    </Pressable>
  );

  if (phase === 'camera') {
    return (
      <View style={styles.cameraRoot}>
        <View style={[styles.cameraHeader, { flexDirection: layout.row }]}>
          <Pressable onPress={() => setPhase('intro')} style={styles.closeBtn} hitSlop={8}>
            <MaterialCommunityIcons name="close" size={20} color={colors.ink} />
          </Pressable>
          <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
            {t('receiptTitle')}
          </Text>
          <Pressable onPress={pickFromLibrary} style={styles.closeBtn} hitSlop={8}>
            <MaterialCommunityIcons name="image-multiple-outline" size={19} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.finderWrap}>
          <View style={styles.finder}>
            <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing="back" />
            <View pointerEvents="none" style={styles.finderOverlay}>
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
          </View>
          <Text size={13} color={colors.muted} align="center" style={{ marginTop: spacing.md }}>
            {t('receiptCameraHint')}
          </Text>
        </View>

        <View style={styles.cameraFooter}>
          <View style={styles.shutterRow}>
            <View style={{ width: 48 }} />
            <Pressable onPress={shoot} style={styles.shutter} accessibilityLabel={t('receiptCamera')}>
              <View style={styles.shutterInner} />
            </Pressable>
            <Pressable onPress={pickFromLibrary} style={styles.galleryBtn}>
              <MaterialCommunityIcons name="image-outline" size={20} color={colors.inkSoft} />
            </Pressable>
          </View>
          <Text size={11} color={colors.faint} align="center">
            {t('receiptOnDevice')}
          </Text>
        </View>
      </View>
    );
  }

  if (phase === 'scanning') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        <View style={[styles.header, { flexDirection: layout.row }]}>
          {closeButton}
          <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
            {t('receiptTitle')}
          </Text>
          <View style={{ width: 36 }} />
        </View>
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
          <Text size={14} color={colors.muted} align="center">
            {t('receiptScanning')}
          </Text>
        </View>
      </View>
    );
  }

  if (phase === 'intro') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        <View style={[styles.header, { flexDirection: layout.row }]}>
          {closeButton}
          <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
            {t('receiptTitle')}
          </Text>
          <View style={{ width: 36 }} />
        </View>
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
            <Button label={t('receiptCamera')} icon="camera-outline" onPress={openCamera} />
            <Button label={t('receiptGallery')} icon="image-multiple-outline" variant="soft" onPress={pickFromLibrary} />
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
            </Card>
          ) : null}

          {notice ? (
            <Text size={12} color={colors.warn} align="center">
              {notice}
            </Text>
          ) : null}
        </ScrollView>
      </View>
    );
  }



  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <View style={[styles.header, { flexDirection: layout.row }]}>
        {closeButton}
        <Text weight="semibold" size={16} style={{ flex: 1 }} align="center">
          {t('receiptTitle')}
        </Text>
        <View style={{ width: 36 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}>
        {notice ? (
          <Card style={{ backgroundColor: colors.warnSoft, borderColor: colors.warnSoft, gap: spacing.sm }}>
            <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
              <MaterialCommunityIcons name="alert-outline" size={18} color={colors.warn} />
              <Text size={12} color={colors.warn} style={{ flex: 1 }} align={layout.textAlign}>
                {notice}
              </Text>
            </View>
            {failure ? (
              <Text size={10} color={colors.faint} align={layout.textAlign} selectable numberOfLines={4}>
                {failure.detail}
              </Text>
            ) : null}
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
            {draft.lines.slice(0, 80).map((line, index) => (
              <Text key={`${index}-${line}`} size={11} color={colors.inkSoft} align={layout.textAlign} selectable>
                {line}
              </Text>
            ))}
          </Card>
        ) : null}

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
              placeholderSize={16}
              style={{ fontSize: 23, minHeight: 58 }}
            />
            {draft?.suggestedTotal !== undefined && !amount ? (
              <Chip label={t('receiptSuggested', {value: draft.suggestedTotal})} icon="calculator-variant-outline" onPress={() => setAmount(draft.suggestedTotal!.toFixed(2))} />
            ) : null}
            <Text size={11} color={colors.faint} align={layout.textAlign}>
              {account ? `${state.settings.currency} · ${account.name}` : ''}
              {engine ? ` · ${t(engine === 'tesseract' ? 'receiptEngineTesseract' : 'receiptEngineMlkit')}` : ''}
            </Text>
          </View>
          <Field label={t('receiptMerchant')} value={merchant} onChangeText={setMerchant} placeholder={t('receiptMerchantPlaceholder')} style={{height: 52, paddingVertical: 0, textAlignVertical: 'center'}} />
          <Field label={t('receiptDate')} value={date} onChangeText={setDate} placeholder={t('receiptDatePlaceholder')} hint={!dateValid ? t('receiptDateInvalid') : undefined} style={{height: 52, paddingVertical: 0, textAlignVertical: 'center'}} />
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

        <View style={{ gap: spacing.sm }}>
          <Button label={t('save')} icon="check" onPress={save} disabled={value === null || !account || !dateValid} />
          <Button label={t('receiptScanAgain')} variant="ghost" icon="camera-outline" onPress={() => setPhase('intro')} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  header: { alignItems: 'center', padding: spacing.lg, gap: spacing.sm },
  cameraHeader: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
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
  cameraRoot: { flex: 1, backgroundColor: colors.canvas },
  finderWrap: { flex: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  finder: {
    flex: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.ink,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
  },
  finderOverlay: { position: 'absolute', top: spacing.lg, left: spacing.lg, right: spacing.lg, bottom: spacing.lg },
  corner: { position: 'absolute', width: 30, height: 30, borderColor: colors.white },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 },
  cameraFooter: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.md },
  shutterRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shutter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.primary,
  },
  shutterInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary },
  galleryBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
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
}));
