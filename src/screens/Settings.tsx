import {allowNotices} from '../lib/localNotices';
import { lockSupported, verifyDevice } from '../lib/appLock';
import type {AppState} from '../types';
import {makeCsv} from '../lib/backup';
import {exportFile,pickBackup} from '../lib/backupFiles';
import Constants from 'expo-constants';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Avatar, Button, Card, CategoryBadge, CountryBadge, Header, Option, Screen, Segmented, Sheet, Text, Toggle, useLayout, type IconName } from '../components/ui';
import { pickAvatar } from '../lib/avatar';
import { useStore } from '../store';
import { CURRENCIES, COUNTRIES, CURRENCY_CODES, currencyForCountry, type CountryCode, type CurrencyCode } from '../lib/money';
import { categoryColor } from '../lib/categories';
import { dayMonth, daysAgo, daysBetween, isoDate, monthKey, monthRange, timeLabel } from '../lib/dates';
import { occurrence } from '../lib/recurring';
import { householdSpend, netWorth, toBase } from '../lib/selectors';
import { supplyStats } from '../lib/supplies';
import { FadeIn, PressScale } from '../components/motion';
import { playSound } from '../lib/sounds';
import { useBackup } from '../lib/useBackup';
import { TimePicker } from '../components/TimePicker';
import { BrandPanel } from '../components/Rosette';
import type { Nav, Route } from '../nav';
import type { Lang } from '../i18n';

export function Settings({ nav }: { nav: Nav }) {
  const { state, t, lang, money, num, actions } = useStore();
  const layout = useLayout();
  const [langSheet, setLangSheet] = useState(false);
  const [countrySheet, setCountrySheet] = useState(false);
  const [currencyPrompt, setCurrencyPrompt] = useState<CountryCode | null>(null);
  const [exportSheet, setExportSheet] = useState(false);
  const [pendingBackup,setPendingBackup]=useState<AppState>();
  const [fileIssue,setFileIssue]=useState(false);
  const [dailyOpen,setDailyOpen]=useState(false);
  const [dailyTime,setDailyTime]=useState('20:00');
  const noticeIssue=()=>actions.showToast({tone:'warn',title:t('noticesUnavailable')});
  const setLock = async (enabled:boolean) => {
    const result=await verifyDevice(t('lockUnlock'),t('cancel'));
    if(result==='ok'||(!enabled&&result==='unsecured')) actions.updateSettings({appLock:enabled});
    else actions.showToast({tone:'warn',title:t(result==='unsecured'?'lockSetDevice':'lockNoChange')});
  };
  const setPush = async (value: boolean) => {
    if (!value) actions.updateSettings({ budgetPush: false });
    else if (await allowNotices()) actions.updateSettings({ budgetPush: true });
    else noticeIssue();
  };
  const saveDaily = async () => {
    if (!(await allowNotices())) { noticeIssue(); return; }
    actions.updateSettings({ dailyReminder: dailyTime });
    setDailyOpen(false);
  };
  const changePhoto = async () => {
    const uri = await pickAvatar();
    if (uri) actions.setAvatar(uri);
  };
  const backup=useBackup();
  const exportData=async(kind:'csv'|'json')=>{try{setFileIssue(false);if(kind==='csv')await exportFile('Feloos-transactions.csv',makeCsv(state),'text/csv');else{await backup();setExportSheet(false);}}catch{setFileIssue(true);}};
  const setBackupReminder=async(on:boolean)=>{if(on&&!(await allowNotices()))noticeIssue();else actions.updateSettings({backupReminder:on});};
  const selectBackup=async()=>{try{setFileIssue(false);const result=await pickBackup();if(result===null)setFileIssue(true);else if(result)setPendingBackup(result);}catch{setFileIssue(true);}};
  const [eraseSheet, setEraseSheet] = useState(false);

  const settings = state.settings;

  const today = isoDate(new Date());
  const goalsSaved = state.goals.reduce((sum, goal) => sum + toBase(state, goal.saved, goal.currency), 0);
  const nextRule = state.recurring
    .map((rule) => ({ rule, due: occurrence(rule.anchor, rule.frequency, rule.nextIndex) }))
    .sort((a, b) => (a.due < b.due ? -1 : 1))[0];
  const household = state.household;
  const householdLeft = toBase(state, household.budget, household.currency) - toBase(state, householdSpend(state, monthRange(monthKey(new Date()))), household.currency);
  const low = state.supplyItems.filter((item) => supplyStats(item, state.supplyEvents).low).length;
  const whole = (value: number) => money(value, undefined, { decimals: 0 });

  // Every page behind this one, with the number you would open it for.
  const pages: { route: Route; icon: IconName; color: string; title: string; value: string; alert?: boolean }[] = [
    { route: 'accounts', icon: 'bank-outline', color: categoryColor('health'), title: t('accountsTitle'), value: whole(netWorth(state)) },
    { route: 'transactions', icon: 'receipt-text-outline', color: categoryColor('transport'), title: t('ledgerTitle'), value: state.txns.length ? num(state.txns.length, 0) : t('tileNone') },
    { route: 'goals', icon: 'target', color: categoryColor('food'), title: t('goalsTitle'), value: state.goals.length ? whole(goalsSaved) : t('tileNone') },
    {
      route: 'recurring', icon: 'calendar-clock', color: categoryColor('bills'), title: t('rulesTitle'),
      value: nextRule ? `${nextRule.rule.title} · ${nextRule.due <= today ? t('ruleOverdue') : dayMonth(nextRule.due, lang)}` : t('tileNone'),
      alert: Boolean(nextRule && nextRule.due <= today),
    },
    { route: 'household', icon: 'home-heart', color: categoryColor('shopping'), title: t('householdTitle'), value: household.enabled ? `${t('remaining')} ${whole(householdLeft)}` : t('tileOff'), alert: household.enabled && householdLeft < 0 },
    { route: 'supplies', icon: 'basket-outline', color: categoryColor('groceries'), title: t('suppliesTitle'), value: low ? t('tileLow', { count: num(low, 0) }) : state.supplyItems.length ? t('tileEnough') : t('tileNone'), alert: low > 0 },
    { route: 'capture', icon: 'message-processing-outline', color: categoryColor('fuel'), title: t('captureTitle'), value: state.captures.length ? t('tileReview', { count: num(state.captures.length, 0) }) : t(actions.captureStatus().enabled ? 'tileOn' : 'tileOff'), alert: state.captures.length > 0 },
    { route: 'ask', icon: 'message-text-outline', color: categoryColor('entertainment'), title: t('askTitle'), value: t('tileAsk') },
  ];

  const section = (label: string) => (
    <Text weight="bold" size={20} align={layout.textAlign} style={styles.sectionLabel}>
      {label}
    </Text>
  );

  /** One line of a settings card: what it is, then its value, a switch or an arrow. */
  const row = ({ icon, label, hint, value, onPress, right, danger, last }: {
    icon: IconName; label: string; hint?: string; value?: string; onPress?: () => void; right?: React.ReactNode; danger?: boolean; last?: boolean;
  }) => (
    <Pressable key={label} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={[styles.row, { flexDirection: layout.row }, !last && styles.line]}>
      <Icon name={icon} weight="duotone" size={24} color={danger ? colors.danger : colors.primary} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text size={15} weight="medium" color={danger ? colors.danger : colors.ink} align={layout.textAlign}>
          {label}
        </Text>
        {hint ? <Text size={12} color={colors.muted} align={layout.textAlign}>{hint}</Text> : null}
      </View>
      {value ? <Text size={14} color={colors.muted}>{value}</Text> : null}
      {right ?? (onPress && !danger ? <Icon name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={18} color={colors.faint} /> : null)}
    </Pressable>
  );

  return (
    <Screen>
      <Header title={t('settingsTitle')} large />

      <BrandPanel id="settings" rtl={layout.isRTL} style={{ padding: spacing.xl }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.lg }}>
          <PressScale onPress={() => void changePhoto()} accessibilityLabel={t(settings.avatar ? 'changePhoto' : 'addPhoto')}>
            <Avatar uri={settings.avatar} name={settings.name} size={76} />
            <View style={styles.photo}>
              <Icon name="camera-outline" size={16} color={colors.white} />
            </View>
          </PressScale>
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="bold" size={24} color={colors.onBrand} align={layout.textAlign} numberOfLines={1}>
              {settings.name || t('you')}
            </Text>
            <Text size={14} color={colors.onBrandMuted} align={layout.textAlign}>
              {t(`country.${settings.country}` as 'country.EG')} · {lang === 'ar' ? CURRENCIES[settings.currency].ar : CURRENCIES[settings.currency].en}
            </Text>
            {settings.avatar ? (
              <Pressable onPress={() => actions.setAvatar(null)} hitSlop={12} accessibilityRole="button" style={{ alignSelf: layout.start }}>
                <Text size={13} weight="semibold" color={colors.onBrandDanger}>{t('removePhoto')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </BrandPanel>

      <View style={[styles.tiles, { flexDirection: layout.row }]}>
        {pages.map((page, index) => (
          <FadeIn key={page.route} delay={index * 35} offset={24} style={styles.tileSlot}>
          <PressScale onPress={() => nav.go(page.route)} accessibilityLabel={`${page.title}: ${page.value}`}>
            <View style={styles.tile}>
              <View style={{ alignItems: layout.start }}>
                <CategoryBadge icon={page.icon} color={page.color} size={46} />
              </View>
              <View style={{ gap: 2 }}>
                <Text weight="semibold" size={15} align={layout.textAlign} numberOfLines={2}>
                  {page.title}
                </Text>
                <Text size={13} weight={page.alert ? 'semibold' : 'regular'} color={page.alert ? colors.danger : colors.muted} align={layout.textAlign} numberOfLines={1}>
                  {page.value}
                </Text>
              </View>
            </View>
          </PressScale>
          </FadeIn>
        ))}
      </View>

      {section(t('sectionAppearance'))}
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
          {(['light', 'dark', 'system'] as const).map((option) => {
            const active = (settings.theme ?? 'system') === option;
            return (
              <Pressable
                key={option}
                onPress={(event) => nav.setTheme(option, event)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.themeOption, active && { backgroundColor: colors.bar }]}
              >
                <Icon
                  name={option === 'system' ? 'cellphone-cog' : option === 'light' ? 'white-balance-sunny' : 'weather-night'}
                  weight={active ? 'fill' : 'regular'}
                  size={26}
                  color={active ? colors.brand : colors.inkSoft}
                />
                <Text size={13} weight={active ? 'semibold' : 'medium'} color={active ? colors.brand : colors.inkSoft}>
                  {t(option === 'system' ? 'themeSystem' : option === 'light' ? 'themeLight' : 'themeDark')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {section(t('sectionGeneral'))}
      <Card padded={false}>
        {row({ icon: 'translate', label: t('chooseLanguage'), value: lang === 'ar' ? 'العربية' : 'English', onPress: () => setLangSheet(true) })}
        {/* The country sets the currency, so they are one choice. */}
        {row({ icon: 'earth', label: t('countryCurrency'), value: `${t(`country.${settings.country}` as 'country.EG')} · ${settings.currency}`, onPress: () => setCountrySheet(true) })}
        {row({
          icon: 'volume-high',
          label: t('startSound'),
          hint: t('startSoundHint'),
          right: (
            <Toggle
              label={t('startSound')}
              value={settings.startSound !== false}
              onChange={(value) => {
                actions.updateSettings({ startSound: value });
                // Switching it on says what it sounds like.
                if (value) playSound('splash');
              }}
            />
          ),
        })}
        {row({
          icon: 'cash',
          label: t('appSounds'),
          hint: t('appSoundsHint'),
          right: (
            <Toggle
              label={t('appSounds')}
              value={settings.appSounds !== false}
              onChange={(value) => {
                actions.updateSettings({ appSounds: value });
                if (value) playSound('income');
              }}
            />
          ),
          last: true,
        })}
      </Card>

      {section(t('sectionNotices'))}
      <Card padded={false}>
        {row({ icon: 'bell-outline', label: t('budgetAlerts'), hint: t('budgetAlertsHint'), right: <Toggle label={t('budgetAlerts')} value={settings.budgetAlerts} onChange={(value) => actions.updateSettings({ budgetAlerts: value })} /> })}
        {settings.budgetAlerts ? (
          <View style={[styles.line, { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, gap: spacing.sm }]}>
            <Text size={13} color={colors.muted} align={layout.textAlign}>{t('alertWhen')}</Text>
            <Segmented
              options={[70, 80, 90].map((value) => ({ value: String(value), label: `${num(value, 0)}%` }))}
              value={String(settings.alertAt)}
              onChange={(value) => actions.updateSettings({ alertAt: Number(value) })}
            />
          </View>
        ) : null}
        {row({
          icon: 'cellphone', label: t('budgetPush'), hint: t('budgetPushHint'),
          right: <Toggle label={t('budgetPush')} disabled={!settings.budgetAlerts} value={!!settings.budgetPush && settings.budgetAlerts} onChange={(value) => void setPush(value)} />,
        })}
        {row({ icon: 'clock-outline', label: t('dailyLogSetting'), value: settings.dailyReminder ? timeLabel(settings.dailyReminder, lang) : t('dailyLogOff'), onPress: () => { setDailyTime(settings.dailyReminder ?? '20:00'); setDailyOpen(true); }, last: true })}
      </Card>

      {section(t('sectionPrivacy'))}
      <Card padded={false}>
        {row({ icon: 'shield-lock-outline', label: t('dataLocal'), hint: t('privacyNote') })}
        {lockSupported ? row({ icon: 'fingerprint', label: t('lockSetting'), hint: t('lockBody'), right: <Toggle label={t('lockSetting')} value={!!settings.appLock} onChange={(value) => void setLock(value)} /> }) : null}
        {row({ icon: 'download-outline', label: t('exportData'), hint: settings.lastBackup === undefined ? t('backupNone') : t('backupLast', { when: daysAgo(daysBetween(new Date(settings.lastBackup), new Date()), lang) }), onPress: () => setExportSheet(true) })}
        {row({ icon: 'bell-outline', label: t('backupRemind'), hint: t('backupRemindHint'), right: <Toggle label={t('backupRemind')} value={!!settings.backupReminder} onChange={(value) => void setBackupReminder(value)} /> })}
        {row({ icon: 'trash-can-outline', label: t('eraseData'), danger: true, onPress: () => setEraseSheet(true), last: true })}
      </Card>

      <View style={{ alignItems: 'center', gap: 4, marginTop: spacing.xl }}>
        <Text size={12} color={colors.faint}>
          {t('appName')} · {t('version')} {Constants.expoConfig?.version}
        </Text>
        <Text size={12} color={colors.faint} align="center">
          {t('madeBy')} {t('author')}
        </Text>
        <Text size={12} color={colors.faint} align="center">
          {t('appTag')}
        </Text>
      </View>

      <Sheet visible={langSheet} onClose={() => setLangSheet(false)} title={t('chooseLanguage')} icon="translate">
        <View style={{ gap: spacing.sm }}>
          {(['en', 'ar'] as Lang[]).map((code) => (
            <Option key={code} label={code === 'ar' ? 'العربية' : 'English'} selected={settings.lang === code} onPress={() => { actions.setLang(code); setLangSheet(false); }} />
          ))}
        </View>
      </Sheet>

      <Sheet visible={countrySheet} onClose={() => setCountrySheet(false)} title={t('countryCurrency')} icon="earth">
        <View style={{ gap: spacing.sm }}>
          {COUNTRIES.map((code: CountryCode) => {
            const meta = CURRENCIES[CURRENCY_CODES.find((c) => CURRENCIES[c].country === code) as CurrencyCode];
            const active = settings.country === code;
            return (
              <Option
                key={code}
                label={t(`country.${code}` as 'country.EG')}
                detail={`${lang === 'ar' ? meta.ar : meta.en} · ${meta.code}`}
                left={<CountryBadge code={meta.country} size={26} />}
                selected={active}
                onPress={() => {
                  const target = currencyForCountry(code);
                  setCountrySheet(false);
                  if (target !== settings.currency) setCurrencyPrompt(code);
                  else actions.setCountry(code);
                }}
              />
            );
          })}
        </View>
      </Sheet>

      <Sheet visible={currencyPrompt !== null} onClose={() => setCurrencyPrompt(null)} title={t('currencyChangeTitle')} icon="currency-usd">
        <View style={{ gap: spacing.md }}>
          <Text size={13} color={colors.inkSoft}>
            {currencyPrompt === null ? '' : t('currencyChangeBody', { from: settings.currency, to: currencyForCountry(currencyPrompt) })}
          </Text>
          <Button
            label={t('currencyConvert', { to: currencyPrompt === null ? '' : currencyForCountry(currencyPrompt) })}
            onPress={() => {
              if (currencyPrompt === null) return;
              const target = currencyForCountry(currencyPrompt);
              actions.changeCurrency(target, 'convert');
              actions.setCountry(currencyPrompt);
              setCurrencyPrompt(null);
            }}
          />
          <Button
            variant="soft"
            label={t('currencyKeep')}
            onPress={() => {
              if (currencyPrompt === null) return;
              const target = currencyForCountry(currencyPrompt);
              actions.changeCurrency(target, 'relabel');
              actions.setCountry(currencyPrompt);
              setCurrencyPrompt(null);
            }}
          />
          <Button variant="ghost" label={t('cancel')} onPress={() => setCurrencyPrompt(null)} />
        </View>
      </Sheet>

      <Sheet
        visible={dailyOpen}
        onClose={() => setDailyOpen(false)}
        title={t('dailyLogSetting')}
        icon="bell-outline"
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button label={t('dailyLogAt', { time: timeLabel(dailyTime, lang) })} onPress={() => void saveDaily()} />
            {settings.dailyReminder ? <Button label={t('dailyLogDisable')} variant="ghost" onPress={() => { actions.updateSettings({ dailyReminder: undefined }); setDailyOpen(false); }} /> : null}
          </View>
        }
      >
        <View style={{ gap: spacing.md }}>
          <TimePicker value={dailyTime} onChange={setDailyTime} />
          <Text size={13} color={colors.muted} align={layout.textAlign}>{t('dailyLogTiming')}</Text>
        </View>
      </Sheet>
      <Sheet visible={exportSheet && !pendingBackup} onClose={() => setExportSheet(false)} title={t('exportData')} icon="download-outline">
        <View style={{gap:spacing.sm}}><Text size={14} color={colors.inkSoft} align={layout.textAlign}>{t('backupPrivate')}</Text><Button label={t('backupCsv')} onPress={()=>void exportData('csv')}/><Button label={t('backupJson')} variant="soft" onPress={()=>void exportData('json')}/><Button label={t('backupRestore')} variant="ghost" onPress={()=>void selectBackup()}/>{fileIssue?<Text color={colors.danger}>{t('backupFailed')}</Text>:null}</View>
      </Sheet>
      {pendingBackup?<Sheet visible onClose={()=>setPendingBackup(undefined)} title={t('backupConfirm')} icon="alert-outline" tone="danger" footer={<Button variant="danger" label={t('backupRestore')} onPress={()=>{actions.restoreBackup(pendingBackup);setPendingBackup(undefined);setExportSheet(false);actions.showToast({tone:'info',title:t('backupDone')});}}/>}><Text align={layout.textAlign}>{t('backupReplace',{count:pendingBackup.txns.length})}</Text></Sheet>:null}

      <Sheet
        visible={eraseSheet}
        onClose={() => setEraseSheet(false)}
        title={t('eraseData')} icon="trash-can-outline" tone="danger"
        footer={
          <Button
            label={t('eraseData')}
            variant="danger"
            onPress={() => {
              actions.eraseAll();
              setEraseSheet(false);
            }}
          />
        }
      >
        <Text size={13} color={colors.inkSoft} align={layout.textAlign}>
          {t('eraseConfirm')}
        </Text>
      </Sheet>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  photo: { position: 'absolute', bottom: -2, end: -2, width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.brand, backgroundColor: colors.onBrand, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md, marginTop: spacing.md },
  tileSlot: { width: '48.4%' },
  tile: { height: 146, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.card, justifyContent: 'space-between' },
  themeOption: { flex: 1, height: 78, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.cardMuted },
  sectionLabel: { marginTop: spacing.xxl, marginBottom: spacing.md },
  row: { alignItems: 'center', gap: spacing.md, minHeight: 62, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
}));
