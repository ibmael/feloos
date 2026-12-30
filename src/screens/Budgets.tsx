import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { colors, radius, spacing, themedStyles } from '../theme';
import { AddTile,
  Button,
  CategoryBadge,
  EmptyState,
  Field,
  Header,
  Screen,
  Sheet,
  Text,
  useLayout,
} from '../components/ui';
import { SummaryPanel } from '../components/SummaryPanel';
import { Glass } from '../components/Glass';
import { PressScale } from '../components/motion';
import { useStore } from '../store';
import { monthKey } from '../lib/dates';
import { budgetUsage } from '../lib/selectors';
import { SPEND_CATEGORIES, categoryColor, categoryIcon, categoryTint, type CategoryId } from '../lib/categories';
import type { Nav } from '../nav';
import { convert, parseAmount } from '../lib/money';

export function Budgets({ nav }: { nav: Nav }) {
  const { state, t, money, num, actions } = useStore();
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
    setAmountText(String(Number(convert(budget.amount, budget.currency, state.settings.currency).toFixed(2))));
    setThreshold(budget.alertAt);
    setSheetOpen(true);
  };

  const amount = parseAmount(amountText) ?? 0;
  const submit = () => {
    if (amount <= 0) return;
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
          <SummaryPanel
            id="budgets"
            label={t('remaining')}
            value={money(totalLimit - totalSpent, undefined, { decimals: 0 })}
            danger={totalSpent > totalLimit}
            note={`${t('spent')} ${money(totalSpent, undefined, { decimals: 0 })} ${t('ofBudget', { amount: money(totalLimit, undefined, { decimals: 0 }) })}`}
          />

          {/* Each budget is a glass: the juice is what is left to spend. */}
          <View style={[styles.glasses, { flexDirection: layout.row }]}>
            {usage.map((entry) => {
              const over = entry.ratio >= 1;
              const warn = entry.ratio >= (entry.budget.alertAt ?? 80) / 100;
              return (
                <PressScale key={entry.budget.id} onPress={() => openEdit(entry.budget.id)} style={styles.glassSlot}>
                  {/* Past the limit there is nothing left to pour, so the glass floods red instead of standing flat. */}
                  <Glass left={over ? 0.86 : 1 - entry.ratio} color={over ? colors.dangerSoft : categoryTint(entry.budget.category)} style={styles.glass}>
                    <View style={{ alignItems: layout.start }}>
                      <CategoryBadge icon={categoryIcon(entry.budget.category)} color={categoryColor(entry.budget.category)} size={46} />
                    </View>
                    <View style={{ gap: 2 }}>
                      <Text weight="medium" size={14} align={layout.textAlign} numberOfLines={1}>
                        {t(`cat.${entry.budget.category}` as 'cat.food')}
                      </Text>
                      <Text weight="bold" size={22} align={layout.textAlign} numberOfLines={1} adjustsFontSizeToFit color={over ? colors.danger : colors.ink}>
                        {money(Math.abs(entry.remaining), undefined, { decimals: 0 })}
                      </Text>
                      <View style={{ flexDirection: layout.row, alignItems: 'center', gap: 4 }}>
                        {over || warn ? <Icon name="alert-outline" size={14} color={over ? colors.danger : colors.ink} /> : null}
                        <Text size={12} align={layout.textAlign} numberOfLines={1} color={over ? colors.danger : colors.inkSoft} style={{ flex: 1 }}>
                          {over ? t('overBudgetTitle') : `${t('remaining')} ${t('ofBudget', { amount: num(entry.limit, 0) })}`}
                        </Text>
                      </View>
                    </View>
                  </Glass>
                </PressScale>
              );
            })}
            {/* An empty glass waiting to be filled. */}
            <View style={styles.glassSlot}><AddTile label={t('addBudget')} onPress={openNew} height={190} /></View>
          </View>
        </>
      )}

      {usage.length === 0 ? <Button label={t('addBudget')} icon="plus" onPress={openNew} style={{ marginTop: spacing.lg }} /> : null}

      <Sheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? t('editBudget') : t('addBudget')} icon="wallet-outline"
        footer={
          <View style={{ gap: spacing.sm }}>
            <Button label={amount > 0 ? t('save') : t('typeAmount')} disabled={amount <= 0} onPress={submit} />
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
            <View style={[styles.grid, { flexDirection: layout.row }]}>
              {SPEND_CATEGORIES.map((cat) => {
                const active = cat.id === category;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => setCategory(cat.id)}
                    style={[styles.gridItem, active && { borderColor: colors.primary, backgroundColor: colors.primaryFaint }]}
                  >
                    <CategoryBadge icon={cat.icon} color={categoryColor(cat.id)} size={34} />
                    <Text size={12} align="center" numberOfLines={1} color={active ? colors.primary : colors.inkSoft}>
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
            placeholder={t('forExample', { value: '3000' })}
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
                actions.showToast({ tone: 'info', icon: 'trash-can-outline', sound: 'removed', title: t('budgetDelete'), body: t('budgetDeleteBody') });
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
  glasses: { flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md, marginTop: spacing.md },
  glassSlot: { width: '48.3%' },
  glass: { height: 190, padding: spacing.lg, justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridItem: {
    width: '23%',
    borderRadius: radius.md,
    borderWidth: 1.5,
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
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
