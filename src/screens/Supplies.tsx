import React, { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { AddTile, Button, Card, CategoryBadge, Chip, EmptyState, Field, Segmented, Sheet, Text, useLayout } from '../components/ui';
import { Glass } from '../components/Glass';
import { categoryColor } from '../lib/categories';
import { SummaryText } from '../components/SummaryPanel';
import { useStore } from '../store';
import { colors, spacing } from '../theme';
import { normalizeDigits, readReceiptAmount } from '../lib/receipt';
import { makeSupplyTransfer } from '../lib/supplyTransfer';
import { withExternalIntent } from '../lib/externalIntent';
import { supplyStats } from '../lib/supplies';
import type { SupplyItem } from '../types';
import { SubPage } from '../components/SubPage';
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
    actions.showToast({ tone: count ? 'done' : 'info', title: t(count ? 'suppliesImported' : 'suppliesAlreadyImported') });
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
    <SubPage
      id="supplies"
      title={t('suppliesTitle')}
      onBack={nav.back}
      hero={rows.length
        ? <SummaryText label={t('suppliesNeeded')} value={num(list.length, 0)} note={t('suppliesOf', { count: num(rows.length, 0) })} />
        : <Text weight="bold" size={22} color={colors.onBrand} align={layout.textAlign}>{t('suppliesPitch')}</Text>}
    >
      <Segmented options={[{ value: 'stock', label: t('suppliesStock') }, { value: 'list', label: t('suppliesList') }, { value: 'history', label: t('suppliesHistory') }]} value={tab} onChange={setTab} />
      <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
        {tab === 'stock' ? <>
          {!rows.length ? (
            <Card style={{ gap: spacing.md }}>
              <Text weight="semibold" size={16} align={layout.textAlign}>{t('suppliesStart')}</Text>
              <View style={{ flexDirection: layout.row, flexWrap: 'wrap', gap: spacing.sm }}>
                {t('suppliesIdeas').split('|').map((idea) => <Chip key={idea} label={idea} icon="plus" tone="primary" onPress={() => { open({ type: 'add' }); setName(idea); }} />)}
              </View>
            </Card>
          ) : rows.map(({ item, quantity: left, low, rate, days }) => (
            // The glass is full at the amount to keep in the house.
            <Glass key={item.id} left={item.target ? left / item.target : 0} color={low ? colors.warnSoft : colors.primarySoft} style={{ minHeight: 176, padding: spacing.lg, gap: spacing.lg, justifyContent: 'space-between' }}>
              <View style={{ flexDirection: layout.row, gap: spacing.md, alignItems: 'center' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text size={17} weight="semibold" align={layout.textAlign} numberOfLines={1}>{item.name}</Text>
                  <Text size={12} weight={low ? 'semibold' : 'regular'} color={low ? colors.warn : colors.inkSoft} align={layout.textAlign}>
                    {low ? t('suppliesLow') : rate > 0 ? t('suppliesRate', { rate: label(rate, item.unit), days }) : t('suppliesNoRate')}
                  </Text>
                </View>
                <Text size={24} weight="bold" color={low ? colors.warn : colors.ink}>{label(left, item.unit)}</Text>
              </View>
              <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
                <Button label={t('suppliesBought')} icon="cart-plus" onPress={() => open({ type: 'buy', item })} style={{ flex: 1 }} />
                {left > 0 ? <Button label={t('suppliesUsed')} variant="soft" icon="minus" onPress={() => open({ type: 'take', item })} style={{ flex: 1 }} /> : null}
              </View>
            </Glass>
          ))}
          <AddTile label={t('suppliesAdd')} onPress={() => open({ type: 'add' })} />
        </> : tab === 'list' ? <>
          <Text size={13} color={colors.muted} align={layout.textAlign}>{t('suppliesListExplain')}</Text>
          {!list.length ? <EmptyState icon="cart-outline" title={t('suppliesListEmpty')} /> : list.map(({ item, toBuy }) => (
            <Card key={item.id} style={{ gap: spacing.md }}>
              <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <CategoryBadge icon="cart-outline" color={categoryColor('groceries')} />
                <Text size={16} weight="semibold" align={layout.textAlign} style={{ flex: 1 }}>{item.name}</Text>
                <Text size={18} weight="bold">{label(toBuy, item.unit)}</Text>
              </View>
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
                <Text size={12} color={colors.muted} align={layout.textAlign}>{new Date(event.at).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB')}{event.cost !== undefined ? ` · ${money(event.cost, event.currency)}` : ''}</Text>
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
      {exchange ? <Sheet visible onClose={() => setExchange(undefined)} title={t(exchange === 'export' ? 'suppliesShare' : 'suppliesImport')} icon="swap-horizontal"
        footer={exchange === 'import' ? <Button label={t('suppliesImport')} disabled={!transferInput.trim()} onPress={applyTransfer} /> : Platform.OS === 'web' ? undefined : <Button label={t('suppliesShare')} onPress={() => { void withExternalIntent(() => Share.share({ message: snapshot })).catch(() => {}); }} />}>
        {exchange === 'export' ? <>
          <Text size={13} align={layout.textAlign}>{t('suppliesShareWarning')}</Text>
          <Field multiline editable={false} value={snapshot} style={{ minHeight: 100, maxHeight: 140 }} />
        </> : <>
          <Field multiline value={transferInput} onChangeText={setTransferInput} maxLength={500000} placeholder={t('suppliesPaste')} style={{ minHeight: 100, maxHeight: 140 }} />
          {transferError ? <Text size={12} color={colors.danger} align={layout.textAlign}>{t('suppliesImportError')}</Text> : null}
        </>}
      </Sheet> : null}
      {panel ? <Sheet visible onClose={() => setPanel(undefined)} title={t(panel.type === 'add' ? 'suppliesAdd' : panel.type === 'take' ? 'suppliesTake' : 'suppliesBuy')} icon="basket-outline"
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
    </SubPage>
  );
}
