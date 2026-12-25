import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, radius, spacing, themedStyles } from '../theme';
import {
  Button,
  Card,
  CategoryBadge,
  EmptyState,
  Field,
  Header,
  Progress,
  Screen,
  Sheet,
  Text,
  useLayout,
} from '../components/ui';
import { useStore } from '../store';
import { monthKey } from '../lib/dates';
import { budgetUsage } from '../lib/selectors';
import { SPEND_CATEGORIES, categoryColor, categoryIcon, categoryTint, type CategoryId } from '../lib/categories';
import type { Nav } from '../nav';
import { convert } from '../lib/money';

export function Budgets({ nav }: { nav: Nav }) {
  const { state, t, money, actions } = useStore();
  const layout = useLayout();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryId>('food');
  const [amountText, setAmountText] = useState('');
  const [threshold, setThreshold] = useState(state.settings.alertAt);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const month = monthKey(new Date());
  const usage = useMemo(() => budgetUsage(state, month), [state, month]);
  const totalLimit = usage.reduce((sum, u) => sum + u.limit, 0);
  const totalSpent = usage.reduce((sum, u) => sum + u.spent, 0);

  const openNew = () => {
    setEditing(null);
    setCategory(SPEND_CATEGORIES.find((c) => !state.budgets.some((b) => b.category === c.id))?.id ?? 'food');
    setAmountText('');
    setThreshold(state.settings.alertAt);
    setSheetOpen(true);
  };

  const openEdit = (id: string) => {
    const budget = state.budgets.find((b) => b.id === id);
    if (!budget) return;
    setEditing(id);
    setCategory(budget.category);
    setAmountText(String(convert(budget.amount, budget.currency, state.settings.currency)));
    setThreshold(budget.alertAt);
    setSheetOpen(true);
  };

  const submit = () => {
    const amount = Number(amountText.replace(/[^\d.]/g, ''));
    if (!amount) return;
    actions.upsertBudget({ id: editing ?? undefined, category, amount, alertAt: threshold });
    setSheetOpen(false);
  };

  return (
    <Screen>
      <Header title={t('budgetsTitle')} large />

      {usage.length === 0 ? (
        <EmptyState icon="wallet-outline" title={t('noBudgets')} body={t('budgetsSub')} />
      ) : (
        <>
          <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, gap: spacing.sm }}>
            <Text size={14} color={colors.muted} align={layout.textAlign}>
              {t('remaining')}
            </Text>
            <Text weight="bold" size={32} align={layout.textAlign} color={totalSpent > totalLimit ? colors.danger : colors.ink}>
              {money(totalLimit - totalSpent, undefined, { decimals: 0 })}
            </Text>
            <Progress value={totalLimit ? totalSpent / totalLimit : 0} color={totalSpent > totalLimit ? colors.danger : colors.primary} height={10} />
            <Text size={13} color={colors.muted} align={layout.textAlign}>
              {t('spent')} {money(totalSpent, undefined, { decimals: 0 })} {t('ofBudget', { amount: money(totalLimit, undefined, { decimals: 0 }) })}
            </Text>
          </View>

          <Card padded={false}>
            {usage.map((entry, index) => {
              const over = entry.ratio >= 1;
              const warn = entry.ratio >= (entry.budget.alertAt ?? 80) / 100;
              const tone = over ? colors.danger : warn ? colors.warn : colors.primary;
              return (
                <Pressable
                  key={entry.budget.id}
                  onPress={() => openEdit(entry.budget.id)}
                  accessibilityRole="button"
                  style={[styles.entry, { flexDirection: layout.row }, index > 0 && styles.entryLine]}
                >
                  <CategoryBadge
                    icon={categoryIcon(entry.budget.category) as never}
                    color={categoryColor(entry.budget.category)}
                    tint={categoryTint(entry.budget.category)}
                  />
                  <View style={{ flex: 1, gap: spacing.sm }}>
                    <View style={{ flexDirection: layout.row, justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
                      <Text weight="semibold" size={15} align={layout.textAlign} style={{ flex: 1 }} numberOfLines={1}>
                        {t(`cat.${entry.budget.category}` as 'cat.food')}
                      </Text>
                      <Text size={13} weight="medium" color={over || warn ? tone : colors.muted}>
                        {over
                          ? t('overBy', { amount: money(Math.abs(entry.remaining), undefined, { decimals: 0 }) })
                          : `${t('remaining')} ${money(entry.remaining, undefined, { decimals: 0 })}`}
                      </Text>
                    </View>
                    <Progress value={entry.ratio} color={tone} height={6} />
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </>
      )}

      <Button label={t('addBudget')} icon="plus" variant="soft" onPress={openNew} style={{ marginTop: spacing.lg }} />

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? t('editBudget') : t('addBudget')}
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button label={t('save')} onPress={submit} />
            {editing ? (
              <Button
                variant="ghost"
                icon="trash-can-outline"
                label={t('budgetDelete')}
                onPress={() => {
                  setConfirmDelete(editing);
                  setSheetOpen(false);
                }}
              />
            ) : null}
          </View>
        }
      >
        <View style={{ gap: spacing.lg }}>
          <View style={{ gap: spacing.sm }}>
            <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
              {t('category')}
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
                    <MaterialCommunityIcons name={cat.icon as never} size={18} color={categoryColor(cat.id)} />
                    <Text size={10} align="center" numberOfLines={1} color={active ? colors.primary : colors.inkSoft}>
                      {t(`cat.${cat.id}` as 'cat.food')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <Field
            label={t('budgetPerMonth')}
            keyboardType="numeric"
            value={amountText}
            onChangeText={setAmountText}
            placeholder="3000"
          />
          <View style={{ gap: spacing.sm }}>
            <Text weight="semibold" size={13} color={colors.muted} align={layout.textAlign}>
              {t('alertAt')}
            </Text>
            <View style={{ flexDirection: layout.row, gap: spacing.sm }}>
              {[70, 80, 90].map((value) => {
                const active = threshold === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setThreshold(value)}
                    style={[styles.threshold, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                  >
                    <Text size={13} weight={active ? 'semibold' : 'medium'} color={active ? colors.primary : colors.inkSoft}>
                      {value}%
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
          {editing ? (
            <Button
              label={t('delete')}
              variant="danger"
              icon="trash-can-outline"
              onPress={() => {
                actions.removeBudget(editing);
                setSheetOpen(false);
              }}
            />
          ) : null}
        </View>
      </Sheet>
      <Sheet
        visible={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={t('budgetDeleteTitle')}
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button
              variant="danger"
              icon="trash-can-outline"
              label={t('budgetDeleteConfirm')}
              onPress={() => {
                if (confirmDelete) actions.removeBudget(confirmDelete);
                setConfirmDelete(null);
                setEditing(null);
                actions.showToast({ tone: 'info', title: t('budgetDelete'), body: t('budgetDeleteBody') });
              }}
            />
            <Button variant="ghost" label={t('cancel')} onPress={() => setConfirmDelete(null)} />
          </View>
        }
      >
        <Text size={13} color={colors.inkSoft} align={layout.textAlign}>
          {t('budgetDeleteBody')}
        </Text>
      </Sheet>
    </Screen>
  );
}

const styles = themedStyles(() => StyleSheet.create({
  entry: { alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  entryLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: {
    width: '23%',
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    gap: 6,
  },
  threshold: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
