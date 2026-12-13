import {allowNotices} from '../lib/localNotices';
import {normalizeDigits} from '../lib/receipt';
import { lockSupported, verifyDevice } from '../lib/appLock';
import type {AppState} from '../types';
import {makeBackup,makeCsv} from '../lib/backup';
import {exportFile,pickBackup} from '../lib/backupFiles';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Avatar, Button, Card, Field, CountryBadge, Header, Screen, Sheet, Text, useLayout, type IconName } from '../components/ui';
import { pickAvatar } from '../lib/avatar';
import { useStore } from '../store';
import { CURRENCIES, COUNTRIES, CURRENCY_CODES, currencyForCountry, type CountryCode, type CurrencyCode } from '../lib/money';
import type { Nav } from '../nav';
import type { Lang } from '../i18n';

export function Settings({ nav }: { nav: Nav }) {
  const { state, t, lang, actions } = useStore();
  const layout = useLayout();
  const [langSheet, setLangSheet] = useState(false);
  const [countrySheet, setCountrySheet] = useState(false);
  const [currencyPrompt, setCurrencyPrompt] = useState<CountryCode | null>(null);
  const [exportSheet, setExportSheet] = useState(false);
  const [pendingBackup,setPendingBackup]=useState<AppState>();
  const [fileIssue,setFileIssue]=useState(false);
  const [dailyOpen,setDailyOpen]=useState(false);
  const [dailyTime,setDailyTime]=useState('20:00');
  const dailyValid=/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(dailyTime);
  const noticeIssue=()=>actions.showToast({tone:'warn',title:t('noticesUnavailable')});
  const setLock = async (enabled:boolean) => {
    const result=await verifyDevice(t('lockUnlock'),t('cancel'));
    if(result==='ok'||(!enabled&&result==='unsecured')) actions.updateSettings({appLock:enabled});
    else actions.showToast({tone:'warn',title:t(result==='unsecured'?'lockSetDevice':'lockNoChange')});
  };
  const exportData=async(kind:'csv'|'json')=>{try{setFileIssue(false);await exportFile(kind==='csv'?'Feloos-transactions.csv':'Feloos-backup.json',kind==='csv'?makeCsv(state):makeBackup(state),kind==='csv'?'text/csv':'application/json');}catch{setFileIssue(true);}};
  const selectBackup=async()=>{try{setFileIssue(false);const result=await pickBackup();if(result===null)setFileIssue(true);else if(result)setPendingBackup(result);}catch{setFileIssue(true);}};
  const [eraseSheet, setEraseSheet] = useState(false);

  const settings = state.settings;

  const SettingsRow = ({
    icon,
    label,
    value,
    onPress,
    tone,
  }: {
    icon: IconName;
    label: string;
    value?: string;
    onPress?: () => void;
    tone?: 'default' | 'danger';
  }) => (
    <Pressable onPress={onPress} style={[styles.row, { flexDirection: layout.row }]}>
      <View style={[styles.rowIcon, tone === 'danger' && { backgroundColor: colors.dangerSoft }]}>
        <MaterialCommunityIcons name={icon} size={17} color={tone === 'danger' ? colors.danger : colors.primary} />
      </View>
      <Text size={14} weight="medium" color={tone === 'danger' ? colors.danger : colors.ink} style={{ flex: 1 }} align={layout.textAlign}>
        {label}
      </Text>
      {value ? (
        <Text size={12} color={colors.muted}>
          {value}
        </Text>
      ) : null}
      {onPress ? (
        <MaterialCommunityIcons name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={18} color={colors.faint} />
      ) : null}
    </Pressable>
  );

  return (
    <Screen>
      <Header title={t('settingsTitle')} subtitle={`${state.settings.name} · ${t('plan')}`} large />

      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
          <Avatar uri={settings.avatar} name={settings.name} size={84} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text weight="semibold" size={16} align={layout.textAlign} numberOfLines={2}>
              {settings.name || t('you')}
            </Text>
            <Text size={12} color={colors.muted} align={layout.textAlign} numberOfLines={1}>
              {t('plan')} · {settings.currency}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
          <Button
            label={settings.avatar ? t('changePhoto') : t('addPhoto')}
            icon="camera-outline"
            variant="soft"
            onPress={async () => {
              const uri = await pickAvatar();
              if (uri) actions.setAvatar(uri);
            }}
            style={{ flex: 1 }}
          />
          {settings.avatar ? (
            <Button label={t('removePhoto')} icon="trash-can-outline" variant="ghost" onPress={() => actions.setAvatar(null)} />
          ) : null}
        </View>
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('sectionAppearance')}
      </Text>

      <Card padded={false} style={{ overflow: 'hidden' }}>
        <View style={{ padding: spacing.lg, gap: spacing.md }}>
          <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
            <MaterialCommunityIcons name="theme-light-dark" size={20} color={colors.primary} />
            <Text weight="medium" size={15} style={{ flex: 1 }} align={layout.textAlign}>
              {t('theme')}
            </Text>
          </View>
          <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
            {(['system', 'light', 'dark'] as const).map((option) => {
              const active = (settings.theme ?? 'system') === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => actions.setTheme(option)}
                  style={[
                    styles.themeOption,
                    active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={option === 'system' ? 'cellphone-cog' : option === 'light' ? 'white-balance-sunny' : 'weather-night'}
                    size={16}
                    color={active ? colors.primary : colors.muted}
                  />
                  <Text size={12} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                    {t(option === 'system' ? 'themeSystem' : option === 'light' ? 'themeLight' : 'themeDark')}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('sectionGeneral')}
      </Text>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <SettingsRow
          icon="translate"
          label={t('chooseLanguage')}
          value={lang === 'ar' ? 'العربية' : 'English'}
          onPress={() => setLangSheet(true)}
        />
        <View style={styles.divider} />
        <SettingsRow
          icon="earth"
          label={t('country')}
          value={t(`country.${settings.country}` as 'country.EG')}
          onPress={() => setCountrySheet(true)}
        />
        <View style={styles.divider} />
        <SettingsRow
          icon="currency-usd"
          label={t('chooseCurrency')}
          value={settings.currency}
          onPress={() => setCountrySheet(true)}
        />
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('sectionMoney')}
      </Text>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <SettingsRow icon="wallet-outline" label={t('accountsTitle')} onPress={() => nav.go('accounts')} />
        <View style={styles.divider} />
        <SettingsRow icon="home-heart" label={t('householdTitle')} onPress={() => nav.go('household')} />
        <View style={styles.divider} />
        <SettingsRow icon="target" label={t('goalsTitle')} onPress={() => nav.go('goals')} />
        <View style={styles.divider} />
        <SettingsRow icon="wallet" label={t('budgetsTitle')} onPress={() => nav.go('budgets')} />
        <SettingsRow icon="calendar-clock" label={t('rulesTitle')} onPress={() => nav.go('recurring')} />
        <SettingsRow icon="magnify" label={t('ledgerTitle')} onPress={() => nav.go('transactions')} />
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('budgetAlerts')}
      </Text>
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <Text size={14} weight="medium" align={layout.textAlign}>
              {t('budgetAlerts')}
            </Text>
            <Text size={11} color={colors.muted} align={layout.textAlign}>
              {t('budgetAlertsHint')}
            </Text>
          </View>
          <Switch
            value={settings.budgetAlerts}
            onValueChange={(value) => actions.updateSettings({ budgetAlerts: value })}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>
        <View style={{flexDirection:layout.row,gap:spacing.md,alignItems:'center'}}><View style={{flex:1}}><Text size={14}>{t('budgetPush')}</Text><Text size={11} color={colors.muted}>{t('budgetPushHint')}</Text></View><Switch accessibilityLabel={t('budgetPush')} disabled={!settings.budgetAlerts} value={!!settings.budgetPush&&settings.budgetAlerts} onValueChange={async v=>{if(!v){actions.updateSettings({budgetPush:false});return;}if(await allowNotices())actions.updateSettings({budgetPush:true});else noticeIssue();}}/></View>
        <Button label={`${t('dailyLogSetting')} · ${settings.dailyReminder??t('dailyLogOff')}`} icon="clock-outline" variant="soft" onPress={()=>{setDailyTime(settings.dailyReminder??'20:00');setDailyOpen(true);}}/>
        <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
          {[70, 80, 90].map((value) => {
            const active = settings.alertAt === value;
            return (
              <Pressable
                key={value}
                onPress={() => actions.updateSettings({ alertAt: value })}
                style={[styles.threshold, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
              >
                <Text size={12} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                  {t('alertAt')} {value}%
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('sectionMore')}
      </Text>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <SettingsRow icon="message-text-outline" label={t('askTitle')} onPress={() => nav.go('ask')} />
        <View style={styles.divider} />
        <SettingsRow icon="message-processing-outline" label={t('captureTitle')} onPress={() => nav.go('capture')} />
      </Card>

      <Text size={12} weight="semibold" color={colors.faint} align={layout.textAlign} style={styles.sectionLabel}>
        {t('sectionPrivacy')}
      </Text>
      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
          <MaterialCommunityIcons name="shield-lock-outline" size={20} color={colors.positive} />
          <View style={{ flex: 1 }}>
            <Text size={13} weight="semibold" align={layout.textAlign}>
              {t('dataLocal')}
            </Text>
            <Text size={11} color={colors.muted} align={layout.textAlign}>
              {t('privacyNote')}
            </Text>
          </View>
        </View>
        {lockSupported?<View style={{flexDirection:layout.row,justifyContent:'space-between',alignItems:'center',gap:spacing.sm}}><View style={{flex:1}}><Text weight="semibold">{t('lockSetting')}</Text><Text size={12} color={colors.muted}>{t('lockBody')}</Text></View><Switch accessibilityLabel={t('lockSetting')} value={!!settings.appLock} onValueChange={v=>void setLock(v)}/></View>:null}
        <Button label={t('exportData')} variant="ghost" icon="download-outline" onPress={() => setExportSheet(true)} />
        <Button label={t('eraseData')} variant="danger" icon="trash-can-outline" onPress={() => setEraseSheet(true)} />
      </Card>

      <View style={{ alignItems: 'center', gap: 4, marginTop: spacing.xl }}>
        <Text size={12} color={colors.faint}>
          {t('appName')} · {t('version')} 1.0.0
        </Text>
        <Text size={11} color={colors.faint} align="center">
          {t('appCredit')}
        </Text>
        <Text size={11} color={colors.faint} align="center">
          {t('appTag')}
        </Text>
      </View>

      <Sheet visible={langSheet} onClose={() => setLangSheet(false)} title={t('chooseLanguage')}>
        <View style={{ gap: spacing.sm }}>
          {(['en', 'ar'] as Lang[]).map((code) => (
            <Pressable
              key={code}
              onPress={() => {
                actions.setLang(code);
                setLangSheet(false);
              }}
              style={[styles.option, settings.lang === code && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
            >
              <Text size={14} weight="medium">
                {code === 'ar' ? 'العربية' : 'English'}
              </Text>
              {settings.lang === code ? <MaterialCommunityIcons name="check" size={18} color={colors.primary} /> : null}
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={countrySheet} onClose={() => setCountrySheet(false)} title={t('country')}>
        <View style={{ gap: spacing.sm }}>
          {COUNTRIES.map((code: CountryCode) => {
            const meta = CURRENCIES[CURRENCY_CODES.find((c) => CURRENCIES[c].country === code) as CurrencyCode];
            const active = settings.country === code;
            return (
              <Pressable
                key={code}
                onPress={() => {
                  const target = currencyForCountry(code);
                  setCountrySheet(false);
                  if (target !== settings.currency) setCurrencyPrompt(code);
                  else actions.setCountry(code);
                }}
                style={[styles.option, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
              >
                <CountryBadge code={meta.country} size={22} />
                <Text size={14} weight="medium" style={{ flex: 1 }}>
                  {t(`country.${code}` as 'country.EG')}
                </Text>
                <Text size={12} color={colors.muted}>
                  {meta.code}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Sheet>

      <Sheet visible={currencyPrompt !== null} onClose={() => setCurrencyPrompt(null)} title={t('currencyChangeTitle')}>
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

      <Sheet visible={dailyOpen} onClose={()=>setDailyOpen(false)} title={t('dailyLogSetting')} footer={<Button label={t('save')} disabled={!dailyValid} onPress={async()=>{if(!dailyValid)return;if(await allowNotices()){actions.updateSettings({dailyReminder:dailyTime});setDailyOpen(false);}else noticeIssue();}}/>}>
        <View style={{gap:spacing.sm}}><Field label={t('dailyLogTime')} placeholder="20:00" value={dailyTime} onChangeText={v=>setDailyTime(normalizeDigits(v.trim()))}/><Text size={12} color={colors.muted}>{t('dailyLogTiming')}</Text>{settings.dailyReminder?<Button label={t('dailyLogDisable')} variant="ghost" onPress={()=>{actions.updateSettings({dailyReminder:undefined});setDailyOpen(false);}}/>:null}</View>
      </Sheet>
      <Sheet visible={exportSheet && !pendingBackup} onClose={() => setExportSheet(false)} title={t('exportData')}>
        <View style={{gap:spacing.sm}}><Text size={13}>{t('backupPrivate')}</Text><Button label={t('backupCsv')} onPress={()=>void exportData('csv')}/><Button label={t('backupJson')} variant="soft" onPress={()=>void exportData('json')}/><Button label={t('backupRestore')} variant="ghost" onPress={()=>void selectBackup()}/>{fileIssue?<Text color={colors.danger}>{t('backupFailed')}</Text>:null}</View>
      </Sheet>
      {pendingBackup?<Sheet visible onClose={()=>setPendingBackup(undefined)} title={t('backupConfirm')} footer={<Button variant="danger" label={t('backupRestore')} onPress={()=>{actions.restoreBackup(pendingBackup);setPendingBackup(undefined);setExportSheet(false);actions.showToast({tone:'info',title:t('backupDone')});}}/>}><Text>{t('backupReplace',{count:pendingBackup.txns.length})}</Text></Sheet>:null}

      <Sheet
        visible={eraseSheet}
        onClose={() => setEraseSheet(false)}
        title={t('eraseData')}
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
  themeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  sectionLabel: { marginTop: spacing.xl, marginBottom: spacing.sm },
  row: { alignItems: 'center', gap: spacing.md, padding: spacing.md },
  rowIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
  threshold: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
}));
