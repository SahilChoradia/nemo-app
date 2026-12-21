import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import { EXPENSE_CATEGORIES } from '../constants/config';
import {
  AppText,
  Button,
  Card,
  CategoryBadge,
  CelebrationModal,
  Chip,
  Input,
  ProgressBar,
  SectionHeader,
  StateView,
} from '../components/UI';
import { useTheme } from '../theme/useTheme';
import { formatINR } from '../utils/format';

export function BudgetsGoalsScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const [totalBudget, setTotalBudget] = useState('');
  const [selectedCat, setSelectedCat] = useState(EXPENSE_CATEGORIES[0]);
  const [catLimit, setCatLimit] = useState('');

  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [topUpAmounts, setTopUpAmounts] = useState({});
  const [celebration, setCelebration] = useState(null);

  const budgetsQuery = useQuery({
    queryKey: ['budgets'],
    queryFn: () => apiFetch('/budgets'),
  });

  const goalsQuery = useQuery({
    queryKey: ['goals'],
    queryFn: () => apiFetch('/goals'),
  });

  useEffect(() => {
    if (budgetsQuery.data?.monthly_budget !== undefined) {
      setTotalBudget(String(budgetsQuery.data.monthly_budget || ''));
    }
  }, [budgetsQuery.data?.monthly_budget]);

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
      queryClient.invalidateQueries({ queryKey: ['goals'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
  };

  const saveBudgetMutation = useMutation({
    mutationFn: (payload) =>
      apiFetch('/budgets', { method: 'PUT', body: JSON.stringify(payload) }),
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setCatLimit('');
      await invalidateAll();
    },
  });

  const createGoalMutation = useMutation({
    mutationFn: (payload) =>
      apiFetch('/goals', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setGoalName('');
      setGoalTarget('');
      await invalidateAll();
    },
  });

  const contributeMutation = useMutation({
    mutationFn: ({ id, amount }) =>
      apiFetch(`/goals/${id}/contribute`, {
        method: 'POST',
        body: JSON.stringify({ amount }),
      }),
    onSuccess: async (res, vars) => {
      setTopUpAmounts((prev) => ({ ...prev, [vars.id]: '' }));
      await invalidateAll();
      if (res.justReached || res.reached) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setCelebration({
          title: `${res.goal.name} reached!`,
          subtitle: `You saved ${formatINR(res.goal.saved)} of your ${formatINR(res.goal.target)} goal.`,
        });
      } else {
        Haptics.selectionAsync().catch(() => {});
      }
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: (id) => apiFetch(`/goals/${id}`, { method: 'DELETE' }),
    onSuccess: invalidateAll,
  });

  const budgetsData = budgetsQuery.data;
  const goals = goalsQuery.data || [];
  const totalSpent = budgetsData?.total_spent || 0;
  const monthlyBudgetNum = Number(budgetsData?.monthly_budget || 0);
  const totalPct = monthlyBudgetNum > 0 ? Math.round((totalSpent / monthlyBudgetNum) * 100) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <AppText style={{ color: colors.muted, fontSize: 12 }}>PLANNING & TARGETS</AppText>
        <AppText weight="extraBold" style={{ fontSize: 26, marginBottom: 14 }}>
          Budgets & Goals
        </AppText>

        <StateView
          loading={budgetsQuery.isLoading || goalsQuery.isLoading}
          error={budgetsQuery.error?.message || goalsQuery.error?.message}
          onRetry={() => {
            budgetsQuery.refetch();
            goalsQuery.refetch();
          }}
        />

        {!budgetsQuery.isLoading && !budgetsQuery.error ? (
          <>
            <Card hero>
              <View style={styles.rowBetween}>
                <View>
                  <AppText style={{ color: colors.heroMuted, fontSize: 12 }}>
                    MONTHLY TOTAL BUDGET
                  </AppText>
                  <AppText weight="extraBold" style={{ color: colors.heroText, fontSize: 24, marginTop: 2 }}>
                    {formatINR(totalSpent)} / {formatINR(monthlyBudgetNum)}
                  </AppText>
                </View>
                {monthlyBudgetNum > 0 ? (
                  <View style={[styles.pctPill, { backgroundColor: colors.heroInner }]}>
                    <AppText
                      weight="extraBold"
                      style={{ color: totalSpent > monthlyBudgetNum ? '#FF9D87' : colors.mint }}
                    >
                      {totalPct}% used
                    </AppText>
                  </View>
                ) : null}
              </View>

              {monthlyBudgetNum > 0 ? (
                <View style={{ marginVertical: 12 }}>
                  <ProgressBar
                    ratio={totalSpent / monthlyBudgetNum}
                    over={totalSpent > monthlyBudgetNum}
                    height={10}
                    trackColor={colors.heroInner}
                  />
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginTop: 4 }}>
                <View style={{ flex: 1 }}>
                  <Input
                    label="Monthly budget limit"
                    prefix="₹"
                    value={totalBudget}
                    onChangeText={setTotalBudget}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 25000"
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
                <Button
                  title="Save"
                  loading={saveBudgetMutation.isPending}
                  onPress={() =>
                    saveBudgetMutation.mutate({
                      monthly_budget: Math.max(0, Number(totalBudget) || 0),
                    })
                  }
                />
              </View>
            </Card>

            <Card>
              <SectionHeader title="Category Budgets" subtitle="Track monthly limits by category" />

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <Chip
                    key={cat}
                    label={cat}
                    selected={selectedCat === cat}
                    onPress={() => setSelectedCat(cat)}
                  />
                ))}
              </ScrollView>

              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', marginBottom: 14 }}>
                <View style={{ flex: 1 }}>
                  <Input
                    label={`${selectedCat} monthly limit`}
                    prefix="₹"
                    value={catLimit}
                    onChangeText={setCatLimit}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 5000"
                    containerStyle={{ marginBottom: 0 }}
                  />
                </View>
                <Button
                  title="Set"
                  loading={saveBudgetMutation.isPending}
                  onPress={() =>
                    saveBudgetMutation.mutate({
                      category: selectedCat,
                      monthly_limit: Math.max(0, Number(catLimit) || 0),
                    })
                  }
                />
              </View>

              {(budgetsData?.budgets || []).length === 0 ? (
                <AppText style={{ color: colors.muted }}>
                  No category budgets set yet. Select a category above to set a rupee limit.
                </AppText>
              ) : (
                budgetsData.budgets.map((b) => {
                  const over = b.monthly_limit > 0 && b.spent > b.monthly_limit;
                  return (
                    <View key={b.id} style={{ marginBottom: 14 }}>
                      <View style={styles.rowBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <CategoryBadge category={b.category} size={32} />
                          <AppText weight="bold">{b.category}</AppText>
                        </View>
                        <AppText
                          weight="semiBold"
                          style={{ color: over ? colors.danger : colors.muted, fontSize: 12 }}
                        >
                          {formatINR(b.spent)} / {formatINR(b.monthly_limit)} ·{' '}
                          {b.remaining >= 0
                            ? `${formatINR(b.remaining)} left`
                            : `${formatINR(Math.abs(b.remaining))} over`}
                        </AppText>
                      </View>
                      <ProgressBar
                        ratio={b.monthly_limit > 0 ? b.spent / b.monthly_limit : 0}
                        over={over}
                      />
                    </View>
                  );
                })
              )}
            </Card>
          </>
        ) : null}

        {!goalsQuery.isLoading && !goalsQuery.error ? (
          <Card>
            <SectionHeader title="Savings Goals" subtitle="Top up goals and celebrate milestones" />

            <Input
              label="Goal name"
              value={goalName}
              onChangeText={setGoalName}
              placeholder="e.g. Emergency Fund"
            />
            <Input
              label="Target amount"
              prefix="₹"
              value={goalTarget}
              onChangeText={setGoalTarget}
              keyboardType="decimal-pad"
              placeholder="e.g. 50000"
            />
            <Button
              title="Add savings goal"
              icon="flag-outline"
              loading={createGoalMutation.isPending}
              onPress={() => {
                const target = Number(goalTarget);
                if (!goalName.trim() || !(target > 0)) return;
                createGoalMutation.mutate({ name: goalName.trim(), target });
              }}
              style={{ marginBottom: 16 }}
            />

            {goals.length === 0 ? (
              <AppText style={{ color: colors.muted }}>
                Create your first rupee savings goal above.
              </AppText>
            ) : (
              goals.map((g) => {
                const pct = Math.min(100, Math.round((g.saved / Math.max(g.target, 1)) * 100));
                const customAdd = topUpAmounts[g.id] || '';
                return (
                  <View
                    key={g.id}
                    style={[
                      styles.goalBox,
                      { backgroundColor: colors.inputBg, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.rowBetween}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Ionicons name="trophy-outline" size={18} color={colors.mintDeep} />
                        <AppText weight="bold" style={{ fontSize: 16 }}>
                          {g.name}
                        </AppText>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert('Delete goal?', g.name, [
                            { text: 'Cancel', style: 'cancel' },
                            {
                              text: 'Delete',
                              style: 'destructive',
                              onPress: () => deleteGoalMutation.mutate(g.id),
                            },
                          ])
                        }
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    </View>

                    <AppText style={{ color: colors.muted, fontSize: 13, marginBottom: 6 }}>
                      {formatINR(g.saved)} of {formatINR(g.target)} ({pct}%)
                    </AppText>
                    <ProgressBar ratio={g.saved / Math.max(g.target, 1)} />

                    <View style={styles.topUpRow}>
                      {[100, 500].map((amt) => (
                        <Button
                          key={amt}
                          title={`+₹${amt}`}
                          variant="secondary"
                          onPress={() => contributeMutation.mutate({ id: g.id, amount: amt })}
                          style={{ paddingVertical: 8, paddingHorizontal: 11 }}
                        />
                      ))}
                      <View style={{ flex: 1 }}>
                        <Input
                          prefix="₹"
                          placeholder="Amount"
                          keyboardType="decimal-pad"
                          value={customAdd}
                          onChangeText={(val) =>
                            setTopUpAmounts((prev) => ({ ...prev, [g.id]: val }))
                          }
                          style={{ paddingVertical: 8 }}
                          containerStyle={{ marginBottom: 0 }}
                        />
                      </View>
                      <Button
                        title="Add"
                        onPress={() => {
                          const n = Number(customAdd);
                          if (n > 0) contributeMutation.mutate({ id: g.id, amount: n });
                        }}
                        style={{ paddingVertical: 9, paddingHorizontal: 14 }}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </Card>
        ) : null}
      </ScrollView>

      <CelebrationModal
        visible={Boolean(celebration)}
        title={celebration?.title}
        subtitle={celebration?.subtitle}
        onClose={() => setCelebration(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, paddingBottom: 34 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pctPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  goalBox: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  topUpRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
});
