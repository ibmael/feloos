import React, { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Button, Card, Chip, EmptyState, Field, Header, Screen, Segmented, Sheet, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { colors, spacing } from '../theme';
import { normalizeDigits, readReceiptAmount } from '../lib/receipt';
import { makeSupplyTransfer } from '../lib/supplyTransfer';
import { withExternalIntent } from '../lib/externalIntent';
import { supplyStats } from '../lib/supplies';
import type { SupplyItem } from '../types';
import type { Nav } from '../nav';

const quantityFrom = (value: string) => {
  const normalized = normalizeDigits(value.trim()).replace(/[٫,]/g, '.');
  return /^\d+(?:\.\d{1,3})?$/.test(normalized) ? Number(normalized) : NaN;
};

type Panel = { type: 'add' } | { type: 'buy' | 'take'; item: SupplyItem };
type Tab = 'stock' | 'list' | 'history';

export function Supplies({ nav }: { nav: Nav }) {
  const { state, t, lang, actions, money, num } = useStore();
  const layout = useLayout();
  const [tab, setTab] = useState<Tab>('stock');
  const [panel, setPanel] = useState<Panel>();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [quantity, setQuantity] = useState('');
  const [threshold, setThreshold] = useState('');
  const [target, setTarget] = useState('');
  const [person, setPerson] = useState('');
  const [cost, setCost] = useState('');
  const [accountId, setAccountId] = useState('');
  const [error, setError] = useState(false);
  const [exchange, setExchange] = useState<'export' | 'import'>();
  const [transferInput, setTransferInput] = useState('');
  const [transferError, setTransferError] = useState(false);
  const snapshot = exchange === 'export' ? makeSupplyTransfer(state.supplyItems, state.supplyEvents) : '';
  const applyTransfer = () => {
    const count = actions.importSupplies(transferInput.trim());
    if (count === null) { setTransferError(true); return; }
    setExchange(undefined);
    actions.showToast({ tone: 'info', title: t(count ? 'suppliesImported' : 'suppliesAlreadyImported') });
  };
  const rows = state.supplyItems.map((item) => ({ item, ...supplyStats(item, state.supplyEvents) }));
  const list = rows.filter((row) => row.low && row.toBuy > 0);
  const itemMap = new Map(state.supplyItems.map((item) => [item.id, item]));
  const people = [...new Set([state.settings.name, ...state.household.members.map((person) => person.name)].filter(Boolean))];
  const label = (q: number, u: string) => `${num(q, 3).replace(/(\.\d*?[1-9])0+$/, '$1')} ${u}`;
  const open = (next: Panel) => {
    setName(''); setUnit(''); setQuantity(next.type === 'add' ? '0' : ''); setThreshold(''); setTarget('');
    setPerson(''); setCost(''); setAccountId(state.accounts.length === 1 ? state.accounts[0].id : ''); setError(false); setPanel(next);
  };
  const submit = () => {
    if (!panel) return;
    const qty = quantityFrom(quantity);
    let saved: boolean;
    if (panel.type === 'add') {
      saved = actions.addSupply({ name, unit, lowAt: quantityFrom(threshold), target: quantityFrom(target), initial: qty });
    } else {
      const price = cost.trim() ? readReceiptAmount(cost) : undefined;
      saved = price !== null && actions.moveSupply({ id: panel.item.id, kind: panel.type, quantity: qty, person, cost: price, accountId });
    }
    if (saved) setPanel(undefined); else setError(true);
  };
  return (
    <Screen>
      <Header title={t('suppliesTitle')} subtitle={t('suppliesSub')} onBack={nav.back} large />
      <Segmented options={[{ value: 'stock', label: t('suppliesStock') }, { value: 'list', label: t('suppliesList') }, { value: 'history', label: t('suppliesHistory') }]} value={tab} onChange={setTab} />
      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        {tab === 'stock' ? <>
          <Button label={t('suppliesAdd')} icon="plus" onPress={() => open({type:'add'})} />
          {!rows.length ? <EmptyState icon="basket-outline" title={t('suppliesEmpty')} /> : rows.map(({ item, quantity: left, low, rate, days }) => (
            <Card key={item.id} style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: layout.row, gap: spacing.md, alignItems: 'center' }}>
                <MaterialCommunityIcons name={low ? 'alert-circle-outline' : 'basket-outline'} color={low ? colors.warn : colors.primary} size={20} />
                <Text size={15} weight="semibold" style={{ flex: 1 }} align={layout.textAlign}>{item.name}</Text>
                <Text size={17} weight="bold" color={low ? colors.warn : colors.ink}>{label(left, item.unit)}</Text>
              </View>
              {low ? <Text size={12} color={colors.warn} align={layout.textAlign}>{t('suppliesLow')}</Text> : null}
              <Text size={12} color={colors.muted} align={layout.textAlign}>{rate > 0 ? t('suppliesRate', { rate: label(rate, item.unit), days }) : t('suppliesNoRate')}</Text>
              <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
                <Chip label={t('suppliesBuy')} icon="cart-plus" onPress={() => open({ type: 'buy', item })} />
                {left > 0 ? <Chip label={t('suppliesTake')} icon="minus" onPress={() => open({ type: 'take', item })} /> : null}
              </View>
            </Card>
          ))}
        </> : tab === 'list' ? <>
          <Text size={13} color={colors.muted} align={layout.textAlign}>{t('suppliesListExplain')}</Text>
          {!list.length ? <EmptyState icon="cart-outline" title={t('suppliesListEmpty')} /> : list.map(({ item, toBuy }) => (
            <Card key={item.id} style={{ gap: spacing.sm }}>
              <Text size={15} weight="semibold" align={layout.textAlign}>{item.name} · {label(toBuy, item.unit)}</Text>
              <Button label={t('suppliesBuy')} variant="soft" icon="cart-plus" onPress={() => open({type:'buy',item})} />
            </Card>
          ))}
        </> : <>
          {!state.supplyEvents.length ? <EmptyState icon="history" title={t('suppliesHistoryEmpty')} /> : [...state.supplyEvents].reverse().map((event) => {
            const item = itemMap.get(event.itemId);
            if (!item) return null;
            return (
              <Card key={event.id} style={{ gap: spacing.xs }}>
                <Text size={14} weight="semibold" align={layout.textAlign}>{item.name} · {label(event.quantity, item.unit)}</Text>
                <Text size={12} color={colors.inkSoft} align={layout.textAlign}>{t(event.kind === 'take' ? 'suppliesTake' : event.kind === 'buy' ? 'suppliesBuy' : 'suppliesInitial')}{event.person ? ` · ${event.person}` : ''}</Text>
                <Text size={11} color={colors.muted} align={layout.textAlign}>{new Date(event.at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}{event.cost !== undefined ? ` · ${money(event.cost, event.currency)}` : ''}</Text>
              </Card>
            );
          })}
        </>}
      </View>
      <Card style={{ marginTop: spacing.lg, gap: spacing.sm }}>
        <Text size={14} weight="semibold" align={layout.textAlign}>{t('suppliesTransfer')}</Text>
        <Text size={12} color={colors.muted} align={layout.textAlign}>{t('suppliesTransferBody')}</Text>
        <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
          {rows.length ? <Chip label={t('suppliesShare')} onPress={() => setExchange('export')} /> : null}
          <Chip label={t('suppliesImport')} onPress={() => {setTransferInput('');setTransferError(false);setExchange('import');}} />
        </View>
      </Card>
      {exchange ? <Sheet visible onClose={() => setExchange(undefined)} title={t(exchange === 'export' ? 'suppliesShare' : 'suppliesImport')}
        footer={exchange === 'import' ? <Button label={t('suppliesImport')} disabled={!transferInput.trim()} onPress={applyTransfer} /> : Platform.OS === 'web' ? undefined : <Button label={t('suppliesShare')} onPress={() => { void withExternalIntent(() => Share.share({ message: snapshot })).catch(() => {}); }} />}>
        {exchange === 'export' ? <>
          <Text size={13} align={layout.textAlign}>{t('suppliesShareWarning')}</Text>
          <Field multiline editable={false} value={snapshot} style={{ minHeight: 100, maxHeight: 140 }} />
        </> : <>
          <Field multiline value={transferInput} onChangeText={setTransferInput} maxLength={500000} placeholder={t('suppliesPaste')} style={{ minHeight: 100, maxHeight: 140 }} />
          {transferError ? <Text size={12} color={colors.danger} align={layout.textAlign}>{t('suppliesImportError')}</Text> : null}
        </>}
      </Sheet> : null}
      {panel ? <Sheet visible onClose={() => setPanel(undefined)} title={t(panel.type === 'add' ? 'suppliesAdd' : panel.type === 'take' ? 'suppliesTake' : 'suppliesBuy')}
        footer={<Button label={t('save')} onPress={submit} />}>
        {panel.type === 'add' ? <>
          <Field label={t('suppliesName')} value={name} onChangeText={setName} maxLength={50} />
          <Field label={t('suppliesUnit')} value={unit} onChangeText={setUnit} maxLength={15} />
          <Field label={t('suppliesInitial')} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />
          <Field label={t('suppliesThreshold')} value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad" />
          <Field label={t('suppliesTarget')} value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
        </> : <>
          <Text size={14} weight="semibold" align={layout.textAlign}>{panel.item.name} · {panel.item.unit}</Text>
          <Field label={t('suppliesQty')} value={quantity} onChangeText={setQuantity} keyboardType="decimal-pad" />
          <Field label={t('suppliesPerson')} value={person} onChangeText={setPerson} maxLength={50} />
          <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
            {people.map((member) => <Chip key={member} label={member} active={member === person} onPress={() => setPerson(member)} />)}
          </View>
          {panel.type === 'buy' ? <>
            <Field label={t('suppliesCost')} hint={t('suppliesCostHint')} value={cost} onChangeText={setCost} keyboardType="decimal-pad" />
            {cost.trim() ? <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
              {state.accounts.map((account) => <Chip key={account.id} label={`${account.name} · ${account.currency}`} active={account.id === accountId} onPress={() => setAccountId(account.id)} />)}
            </View> : null}
          </> : null}
        </>}
        {error ? <Text size={12} color={colors.danger} align={layout.textAlign}>{t(panel.type === 'add' ? 'suppliesAddError' : 'suppliesMoveError')}</Text> : null}
      </Sheet> : null}
    </Screen>
  );
}
