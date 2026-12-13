import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, EmptyState, Field, Header, Progress, Screen, Sheet, Text, useLayout } from '../components/ui';
import { useStore } from '../store';
import { monthKey, monthRange, dayLabel } from '../lib/dates';
import { householdSpend } from '../lib/selectors';
import { categoryColor, categoryIcon, categoryTint } from '../lib/categories';
import { CategoryBadge } from '../components/ui';
import type { Nav } from '../nav';
import { convert } from '../lib/money';

export function Household({ nav }: { nav: Nav }) {
  const { state, t, lang, money, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [memberName, setMemberName] = useState('');
  const [budgetText, setBudgetText] = useState(String(convert(state.household.budget, state.household.currency, state.settings.currency)));

  const month = monthKey(new Date());
  const range = useMemo(() => monthRange(month), [month]);
  const spent = householdSpend(state, range);
  const ratio = state.household.budget ? spent / state.household.budget : 0;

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
    <Screen>
      <Header title={t('householdTitle')} subtitle={t('householdSub')} onBack={nav.back} large />
      <Button label={t('suppliesTitle')} icon="basket-outline" variant="soft" onPress={() => nav.go('supplies')} style={{ marginBottom: spacing.md }} />

      <Card style={{ gap: spacing.md }}>
        <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
          <View style={styles.badge}>
            <MaterialCommunityIcons name="home-heart" size={20} color={colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text weight="semibold" size={15} align={layout.textAlign}>
              {state.household.name}
            </Text>
            <Text size={11} color={colors.muted} align={layout.textAlign}>
              {t('sharedBudget')} · {money(state.household.budget, state.household.currency, { decimals: 0 })}
            </Text>
          </View>
          <Switch
            value={state.household.enabled}
            onValueChange={(value) => actions.updateHousehold({ enabled: value })}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.white}
          />
        </View>
        <Progress value={ratio} color={ratio > 1 ? colors.danger : colors.primary} height={10} />
        <View style={{ flexDirection: layout.row, justifyContent: 'space-between' }}>
          <Text size={12} color={colors.muted}>
            {t('spent')} {money(spent, state.household.currency, { decimals: 0 })}
          </Text>
          <Text size={12} color={ratio > 1 ? colors.danger : colors.positive} weight="medium">
            {t('remaining')} {money(Math.abs(state.household.budget - spent), state.household.currency, { decimals: 0 })}
          </Text>
        </View>
      </Card>

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <View style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center' }}>
          <Text weight="semibold" size={15}>
            {t('members')}
          </Text>
          <Pressable onPress={() => setSheetOpen(true)} hitSlop={6}>
            <Text size={13} color={colors.primary} weight="medium">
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
            state.household.members.map((member) => (
              <View key={member.id} style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                <View style={styles.avatar}>
                  <Text weight="semibold" size={13} color={colors.primary}>
                    {member.name.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text size={13} weight="medium" align={layout.textAlign}>
                    {member.name}
                  </Text>
                  <Text size={11} color={colors.muted} align={layout.textAlign}>
                    {Math.round(member.share * 100)}% {t('shareOf')} · {money(spent * member.share, state.household.currency, { decimals: 0 })}
                  </Text>
                </View>
                {state.household.members.length > 1 ? (
                  <Pressable onPress={() => actions.removeMember(member.id)} hitSlop={8}>
                    <MaterialCommunityIcons name="close-circle-outline" size={18} color={colors.faint} />
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
        </Card>
      </View>

      <View style={{ marginTop: spacing.xl, gap: spacing.sm }}>
        <Text weight="semibold" size={15}>
          {t('sharedExpenses')}
        </Text>
        <Card padded={false} style={{ overflow: 'hidden' }}>
          {shared.length === 0 ? (
            <EmptyState icon="home-outline" title={t('noData')} />
          ) : (
            shared.map((txn, index) => (
              <View key={txn.id}>
                <View style={[styles.row, { flexDirection: layout.row }]}>
                  <CategoryBadge
                    icon={categoryIcon(txn.category) as never}
                    color={categoryColor(txn.category)}
                    tint={categoryTint(txn.category)}
                    size={34}
                  />
                  <View style={{ flex: 1 }}>
                    <Text size={13} weight="medium" align={layout.textAlign} numberOfLines={1}>
                      {txn.merchant || txn.note || t(`cat.${txn.category}` as 'cat.food')}
                    </Text>
                    <Text size={11} color={colors.muted} align={layout.textAlign}>
                      {dayLabel(txn.date, lang)}
                    </Text>
                  </View>
                  <Text size={13} weight="semibold">
                    {money(txn.amount, txn.currency, { decimals: 0 })}
                  </Text>
                </View>
                {index < shared.length - 1 ? <View style={styles.divider} /> : null}
              </View>
            ))
          )}
        </Card>
      </View>

      <Card style={{ marginTop: spacing.xl, gap: spacing.md }}>
        <Text weight="semibold" size={14} align={layout.textAlign}>
          {t('sharedBudget')}
        </Text>
        <Field
          value={budgetText}
          onChangeText={setBudgetText}
          keyboardType="numeric"
          onEndEditing={() => {
            const value = Number(budgetText.replace(/[^\d.]/g, ''));
            if (value) actions.updateHousehold({ budget: value, currency: state.settings.currency });
          }}
        />
        <Text size={11} color={colors.faint} align={layout.textAlign}>
          {t('splitEvenly')}
        </Text>
      </Card>

      {state.txns.some((txn) => txn.pot) ? (
        <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
          <Text weight="semibold" size={15} align={layout.textAlign}>{t('txnOtherPot')}</Text>
          {[...new Set(state.txns.flatMap((txn) => txn.pot ? [txn.pot] : []))].map((pot) => (
            <Card key={pot} style={{ gap: spacing.sm }}>
              <Text weight="semibold" size={14} align={layout.textAlign}>{pot}</Text>
              {state.txns.filter((txn) => txn.pot === pot).map((txn) => (
                <Pressable key={txn.id} accessibilityRole="button" onPress={() => nav.go('edit-txn', txn.id)} style={{ flexDirection: layout.row, justifyContent: 'space-between', gap: spacing.sm }}>
                  <Text size={12} style={{ flex: 1 }} align={layout.textAlign}>{txn.merchant || t(`cat.${txn.category}`)}</Text>
                  <Text size={12} color={txn.kind === 'income' ? colors.positive : colors.ink}>{txn.kind === 'income' ? '+' : '−'}{money(txn.amount, txn.currency)}</Text>
                </Pressable>
              ))}
            </Card>
          ))}
        </View>
      ) : null}

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('addMember')}
        footer={<Button label={t('save')} onPress={addMember} />}
      >
        <Field label={t('memberName')} value={memberName} onChangeText={setMemberName} autoFocus />
      </Sheet>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryFaint, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primaryFaint, alignItems: 'center', justifyContent: 'center' },
  row: { alignItems: 'center', gap: spacing.md, padding: spacing.md },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.md },
}));
