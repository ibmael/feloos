import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import { Button, Card, EmptyState, Field, Header, Progress, Screen, Sheet, Text, useLayout } from '../components/ui';
import { Donut } from '../components/charts';
import { useStore } from '../store';
import type { Nav } from '../nav';

export function Goals({ nav }: { nav: Nav }) {
  const { state, t, money, num, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [contributeTo, setContributeTo] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState('');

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
    <Screen>
      <Header title={t('goalsTitle')} subtitle={t('goalsSub')} onBack={nav.back} large />

      {state.goals.length === 0 ? (
        <EmptyState icon="target" title={t('noGoals')} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {state.goals.map((goal) => {
            const ratio = goal.target ? Math.min(1, goal.saved / goal.target) : 0;
            const done = goal.saved >= goal.target;
            return (
              <Card key={goal.id} style={{ gap: spacing.md }}>
                <View style={{ flexDirection: layout.row, alignItems: 'center', gap: spacing.lg }}>
                  <Donut
                    slices={
                      done
                        ? [{ value: 1, color: colors.positive }]
                        : [
                            { value: Math.max(goal.saved, 0.0001), color: colors.primary },
                            { value: Math.max(goal.target - goal.saved, 0.0001), color: colors.border },
                          ]
                    }
                    size={64}
                    thickness={7}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 6 }}>
                      <MaterialCommunityIcons name="target" size={15} color={colors.primary} />
                      <Text weight="semibold" size={15} align={layout.textAlign} numberOfLines={1} style={{ flex: 1 }}>
                        {goal.name}
                      </Text>
                    </View>
                    <Text size={12} color={colors.muted} align={layout.textAlign}>
                      {money(goal.saved, goal.currency, { decimals: 0 })} / {money(goal.target, goal.currency, { decimals: 0 })}
                    </Text>
                    <Text size={11} color={done ? colors.positive : colors.faint} weight="medium" align={layout.textAlign}>
                      {done ? t('goalReached') : `${num(Math.round(ratio * 100), 0)}%`}
                    </Text>
                  </View>
                </View>
                <Progress value={ratio} color={done ? colors.positive : colors.primary} />
                <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
                  <Button
                    label={t('contribute')}
                    variant="soft"
                    icon="plus"
                    onPress={() => setContributeTo(goal.id)}
                    style={{ flex: 1 }}
                  />
                  <Pressable onPress={() => actions.removeGoal(goal.id)} style={styles.deleteBtn} hitSlop={6}>
                    <MaterialCommunityIcons name="trash-can-outline" size={18} color={colors.danger} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      <Button label={t('addGoal')} icon="plus" onPress={() => setSheetOpen(true)} style={{ marginTop: spacing.lg }} />

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t('addGoal')}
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
        title={t('contribute')}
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
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  deleteBtn: {
    width: 48,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
