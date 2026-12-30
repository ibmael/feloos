import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, spacing, themedStyles } from '../theme';
import { Button, Card, EmptyState, Field, Sheet, Text, Toggle, useLayout } from '../components/ui';
import { SummaryText } from '../components/SummaryPanel';
import { TxnRow } from '../components/TxnRow';
import { useStore } from '../store';
import { monthKey, monthRange } from '../lib/dates';
import { householdSpend, toBase } from '../lib/selectors';
import { categoryColor } from '../lib/categories';
import { CategoryBadge } from '../components/ui';
import { SubPage } from '../components/SubPage';
import type { Nav } from '../nav';
import { convert } from '../lib/money';
import { readReceiptAmount } from '../lib/receipt';

/** One disc colour each, in the order they joined. */
const MEMBER_COLORS = (['transport', 'shopping', 'health', 'bills', 'fuel'] as const).map(categoryColor);

export function Household({ nav }: { nav: Nav }) {
  const { state, t, money, num, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [budgetText, setBudgetText] = useState('');
  const budgetValue = readReceiptAmount(budgetText);
  const openBudget = () => {
    setBudgetText(String(Math.round(convert(state.household.budget, state.household.currency, state.settings.currency))));
    setBudgetOpen(true);
  };
  const saveBudget = () => {
    if (!budgetValue) return;
    actions.updateHousehold({ budget: budgetValue, currency: state.settings.currency });
    setBudgetOpen(false);
  };

  const month = monthKey(new Date());
  const range = useMemo(() => monthRange(month), [month]);
  const spent = householdSpend(state, range);
  // Spending comes in the main currency; the budget may have been set in another.
  const limit = toBase(state, state.household.budget, state.household.currency);
  const ratio = limit ? spent / limit : 0;

  const shared = state.txns
    .filter((txn) => txn.household && txn.date.startsWith(month))
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .slice(0, 6);

  const addMember = () => {
    if (!memberName.trim()) return;
    actions.addMember(memberName.trim());
    setMemberName('');
    setSheetOpen(false);
  };

  return (
    <SubPage
      id="household"
      title={t('householdTitle')}
      onBack={nav.back}
      hero={
        <SummaryText
          label={t('remaining')}
          danger={ratio > 1}
          value={money(limit - spent, undefined, { decimals: 0 })}
          note={`${t('spent')} ${money(spent, undefined, { decimals: 0 })} ${t('ofBudget', { amount: money(limit, undefined, { decimals: 0 }) })}`}
        >
          <Button variant="onBrand" icon="pencil-outline" label={t('editBudget')} onPress={openBudget} style={{ marginTop: spacing.md }} />
        </SummaryText>
      }
    >

      <Card padded={false} style={{ paddingVertical: spacing.xs }}>
        <View style={[styles.row, { flexDirection: layout.row }]}>
          <CategoryBadge icon="home-heart" color={categoryColor('rent')} />
          <Text weight="semibold" size={15} style={{ flex: 1 }} align={layout.textAlign}>{t('householdUse')}</Text>
          <Toggle label={t('householdUse')} value={state.household.enabled} onChange={(value) => actions.updateHousehold({ enabled: value })} />
        </View>
        <View style={styles.divider} />
        <Pressable accessibilityRole="button" onPress={() => nav.go('supplies')} style={[styles.row, { flexDirection: layout.row }]}>
          <CategoryBadge icon="basket-outline" color={categoryColor('groceries')} />
          <Text weight="semibold" size={15} style={{ flex: 1 }} align={layout.textAlign}>{t('suppliesTitle')}</Text>
          <Icon name={layout.isRTL ? 'chevron-left' : 'chevron-right'} size={20} color={colors.faint} />
        </Pressable>
      </Card>

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <View style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center' }}>
          <Text weight="bold" size={20} align={layout.textAlign}>
            {t('members')}
          </Text>
          <Pressable onPress={() => setSheetOpen(true)} hitSlop={6}>
            <Text size={14} color={colors.primary} weight="semibold">
              {t('addMember')}
            </Text>
          </Pressable>
        </View>
        <Card style={{ gap: spacing.md }}>
          {state.household.members.length === 0 ? (
            <Text size={12} color={colors.muted} align={layout.textAlign}>
              {t('noMembers')}
            </Text>
          ) : (
            state.household.members.map((member, index) => (
              <View key={member.id} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <View style={[styles.avatar, { backgroundColor: MEMBER_COLORS[index % MEMBER_COLORS.length] }]}>
                  <Text weight="semibold" size={17} color={colors.white}>
                    {(member.name || t('you')).slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text size={15} weight="semibold" align={layout.textAlign}>
                    {member.name || t('you')}
                  </Text>
                  <Text size={12} color={colors.muted} align={layout.textAlign}>
                    {t('shareOf')} {num(Math.round(member.share * 100), 0)}% · {money(spent * member.share, undefined, { decimals: 0 })}
                  </Text>
                </View>
                {state.household.members.length > 1 ? (
                  <Pressable onPress={() => actions.removeMember(member.id)} hitSlop={14} accessibilityRole="button" accessibilityLabel={t('removeNamed', { name: member.name })}>
                    <Icon name="trash-can-outline" size={20} color={colors.muted} />
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
        </Card>
      </View>

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <Text weight="bold" size={20} align={layout.textAlign}>
          {t('sharedExpenses')}
        </Text>
        <Card padded={false} style={{ paddingVertical: spacing.sm }}>
          {shared.length === 0 ? (
            <EmptyState icon="home-outline" title={t('noData')} />
          ) : (
            shared.map((txn) => <TxnRow key={txn.id} txn={txn} onPress={() => nav.go('edit-txn', txn.id)} />)
          )}
        </Card>
      </View>

      {state.txns.some((txn) => txn.pot) ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          <Text weight="semibold" size={15} align={layout.textAlign}>{t('txnOtherPot')}</Text>
          {[...new Set(state.txns.flatMap((txn) => txn.pot ? [txn.pot] : []))].map((pot) => (
            <Card key={pot} padded={false} style={{ paddingVertical: spacing.sm }}>
              <Text weight="semibold" size={15} align={layout.textAlign} style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>{pot}</Text>
              {state.txns.filter((txn) => txn.pot === pot).map((txn) => <TxnRow key={txn.id} txn={txn} onPress={() => nav.go('edit-txn', txn.id)} />)}
            </Card>
          ))}
        </View>
      ) : null}

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('addMember')} icon="account-outline"
        footer={<Button label={memberName.trim() ? t('save') : t('typeName')} disabled={!memberName.trim()} onPress={addMember} />}
      >
        <Field label={t('memberName')} value={memberName} onChangeText={setMemberName} autoFocus />
      </Sheet>

      <Sheet visible={budgetOpen} onClose={() => setBudgetOpen(false)} title={t('sharedBudget')} icon="home-heart" footer={<Button label={budgetValue ? t('save') : t('typeAmount')} disabled={!budgetValue} onPress={saveBudget} />}>
        <Field label={`${t('sharedBudget')} · ${state.settings.currency}`} value={budgetText} onChangeText={setBudgetText} keyboardType="decimal-pad" autoFocus />
      </Sheet>
    </SubPage>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  row: { alignItems: 'center', gap: spacing.md, paddingVertical: 10, paddingHorizontal: spacing.lg },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
}));
