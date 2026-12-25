import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, spacing } from '../theme';
import { AddTile, Button, EmptyState, Field, IconButton, Sheet, Text, useLayout } from '../components/ui';
import { Glass } from '../components/Glass';
import { SummaryText } from '../components/SummaryPanel';
import { useStore } from '../store';
import { toBase } from '../lib/selectors';
import { SubPage } from '../components/SubPage';
import type { Nav } from '../nav';

export function Goals({ nav }: { nav: Nav }) {
  const { state, t, money, num, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [contributeTo, setContributeTo] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState('');

  const savedTotal = state.goals.reduce((sum, goal) => sum + toBase(state, goal.saved, goal.currency), 0);
  const targetTotal = state.goals.reduce((sum, goal) => sum + toBase(state, goal.target, goal.currency), 0);

  const submitGoal = () => {
    const value = Number(target.replace(/[^\d.]/g, ''));
    if (!name.trim() || !value) return;
    actions.addGoal({ name: name.trim(), target: value });
    setName('');
    setTarget('');
    setSheetOpen(false);
  };

  const submitContribution = () => {
    const value = Number(contributeAmount.replace(/[^\d.]/g, ''));
    if (!contributeTo || !value) return;
    actions.contributeToGoal(contributeTo, value);
    setContributeTo(null);
    setContributeAmount('');
  };

  return (
    <SubPage
      id="goals"
      title={t('goalsTitle')}
      onBack={nav.back}
      hero={
        <SummaryText
          label={t('goalsSaved')}
          value={money(savedTotal, undefined, { decimals: 0 })}
          note={state.goals.length ? t('ofBudget', { amount: money(targetTotal, undefined, { decimals: 0 }) }) : t('goalsSub')}
        />
      }
    >

      {state.goals.length === 0 ? (
        <EmptyState icon="target" title={t('noGoals')} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {/* A goal is a glass that fills up as money goes in. */}
          {state.goals.map((goal) => {
            const ratio = goal.target ? Math.min(1, goal.saved / goal.target) : 0;
            const done = goal.saved >= goal.target;
            return (
              <Glass key={goal.id} left={ratio} color={done ? colors.positiveSoft : colors.primarySoft} style={styles.goal}>
                <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.md }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text weight="semibold" size={17} align={layout.textAlign} numberOfLines={1}>
                      {goal.name}
                    </Text>
                    <Text size={13} color={colors.inkSoft} align={layout.textAlign}>
                      {money(goal.saved, goal.currency, { decimals: 0 })} {t('ofBudget', { amount: money(goal.target, goal.currency, { decimals: 0 }) })}
                    </Text>
                  </View>
                  <Text weight="bold" size={30} color={done ? colors.positive : colors.ink}>
                    {num(Math.floor(ratio * 100), 0)}%
                  </Text>
                </View>
                <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
                  {done ? (
                    <View style={{ flex: 1, flexDirection: layout.row, alignItems: 'center', gap: spacing.sm }}>
                      <Icon name="check-circle" weight="fill" size={22} color={colors.positive} />
                      <Text weight="semibold" size={15} color={colors.positive}>{t('goalReached')}</Text>
                    </View>
                  ) : (
                    <Button label={t('contribute')} icon="plus" onPress={() => setContributeTo(goal.id)} style={{ flex: 1 }} />
                  )}
                  <IconButton icon="trash-can-outline" color={colors.danger} onPress={() => actions.removeGoal(goal.id)} accessibilityLabel={t('removeNamed', { name: goal.name })} />
                </View>
              </Glass>
            );
          })}
        </View>
      )}

      <View style={{ marginTop: spacing.md }}><AddTile label={t('addGoal')} onPress={() => setSheetOpen(true)} /></View>

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('addGoal')} icon="target"
        footer={<Button label={t('save')} onPress={submitGoal} />}
      >
        <View style={{ gap: spacing.lg }}>
          <Field label={t('goalName')} value={name} onChangeText={setName} placeholder={t('goalName')} />
          <Field
            label={t('goalTarget')}
            value={target}
            onChangeText={setTarget}
            keyboardType="numeric"
            placeholder="10000"
          />
        </View>
      </Sheet>

      <Sheet
        visible={Boolean(contributeTo)}
        onClose={() => setContributeTo(null)}
        title={t('contribute')} icon="cash"
        footer={<Button label={t('save')} onPress={submitContribution} />}
      >
        <Field
          label={t('contributeAmount')}
          value={contributeAmount}
          onChangeText={setContributeAmount}
          keyboardType="numeric"
          autoFocus
        />
      </Sheet>
    </SubPage>
  );
}

const styles = StyleSheet.create({ goal: { minHeight: 164, padding: spacing.lg, justifyContent: 'space-between', gap: spacing.lg } });
