import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import { Nemo } from '../components/Nemo';
import {
  AppText,
  Button,
  Card,
  CategoryBadge,
  ProgressBar,
  SectionHeader,
  StateView,
} from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';
import { formatINR } from '../utils/format';

export function DashboardScreen({ navigation }) {
  const { colors } = useTheme();
  const profile = useAuthStore((s) => s.profile);

  const { data, isLoading, isRefetching, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiFetch('/dashboard'),
  });

  const actual = data?.actual || {};
  const estimate = data?.estimate || {};
  const insights = data?.insights || {};
  const breakdown = data?.breakdown || [];
  const recent = data?.recentTransactions || [];
  const goals = data?.goals || [];
  const mood = data?.nemoMood || 'idle';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <AppText style={{ color: colors.muted, fontSize: 13 }}>
              Welcome back, {profile?.name || 'there'}
            </AppText>
            <AppText weight="extraBold" style={{ fontSize: 26 }}>
              Financial Overview
            </AppText>
          </View>
          <Button
            title="Ask Nemo"
            icon="sparkles-outline"
            onPress={() => navigation.navigate('Chat')}
            style={{ paddingVertical: 10, paddingHorizontal: 14 }}
          />
        </View>

        <StateView loading={isLoading} error={error?.message} onRetry={refetch} />

        {!isLoading && !error && data ? (
          <>
            <Card hero>
              <View style={styles.heroTop}>
                <View style={{ flex: 1 }}>
                  <AppText
                    weight="semiBold"
                    style={{ color: colors.heroMuted, fontSize: 12, letterSpacing: 0.4 }}
                  >
                    LEFT THIS MONTH (ACTUAL)
                  </AppText>
                  <AppText
                    weight="extraBold"
                    style={{
                      fontSize: 34,
                      marginTop: 4,
                      color: actual.leftThisMonth < 0 ? '#FF9D87' : colors.heroText,
                    }}
                  >
                    {formatINR(actual.leftThisMonth)}
                  </AppText>
                </View>
                <Nemo mood={mood} size={84} pose={mood === 'alert' ? 'wave' : 'jar'} />
              </View>

              <View style={styles.heroStatsRow}>
                <View style={[styles.heroStatTile, { backgroundColor: colors.heroInner }]}>
                  <View style={styles.statLabelRow}>
                    <Ionicons name="arrow-down-circle-outline" size={15} color={colors.mint} />
                    <AppText style={{ color: colors.heroMuted, fontSize: 12 }}>
                      Income
                    </AppText>
                  </View>
                  <AppText weight="extraBold" style={{ color: colors.heroText, fontSize: 17, marginTop: 2 }}>
                    {formatINR(actual.income)}
                  </AppText>
                </View>

                <View style={[styles.heroStatTile, { backgroundColor: colors.heroInner }]}>
                  <View style={styles.statLabelRow}>
                    <Ionicons name="arrow-up-circle-outline" size={15} color="#FFB19E" />
                    <AppText style={{ color: colors.heroMuted, fontSize: 12 }}>
                      Spent
                    </AppText>
                  </View>
                  <AppText weight="extraBold" style={{ color: colors.heroText, fontSize: 17, marginTop: 2 }}>
                    {formatINR(actual.spent)}
                  </AppText>
                </View>
              </View>

              <View style={[styles.estimateBox, { backgroundColor: colors.heroInner }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name="analytics-outline" size={16} color={colors.mint} />
                  <AppText weight="bold" style={{ color: colors.heroText, fontSize: 13 }}>
                    Estimate (≈): Projected spend {formatINR(estimate.projectedSpend)}
                  </AppText>
                </View>
                <AppText style={{ color: colors.heroMuted, fontSize: 11, marginTop: 3 }}>
                  Based on day {estimate.dayOfMonth} of {estimate.daysInMonth} pace vs actual {formatINR(actual.spent)}.
                </AppText>
              </View>
            </Card>

            <View style={styles.gridRow}>
              <Card style={styles.gridCard}>
                <Ionicons name="flame-outline" size={20} color={colors.ink} />
                <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                  Top expense
                </AppText>
                <AppText weight="extraBold" style={{ fontSize: 16, marginTop: 2 }} numberOfLines={1}>
                  {insights.largestExpense ? insights.largestExpense.category : 'None yet'}
                </AppText>
                <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12 }}>
                  {insights.largestExpense ? formatINR(insights.largestExpense.spent) : '₹0'}
                </AppText>
              </Card>

              <Card style={styles.gridCard}>
                <Ionicons
                  name="warning-outline"
                  size={20}
                  color={insights.overBudgetCategories?.length ? colors.danger : colors.mintDeep}
                />
                <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                  Over budget
                </AppText>
                <AppText
                  weight="extraBold"
                  style={{
                    fontSize: 16,
                    marginTop: 2,
                    color: insights.overBudgetCategories?.length ? colors.danger : colors.ink,
                  }}
                  numberOfLines={1}
                >
                  {insights.overBudgetCategories?.length
                    ? `${insights.overBudgetCategories.length} over`
                    : 'All on track'}
                </AppText>
                <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                  {insights.overBudgetCategories?.length
                    ? insights.overBudgetCategories.map((c) => c.category).join(', ')
                    : 'Within limits'}
                </AppText>
              </Card>
            </View>

            <View style={styles.gridRow}>
              <Card style={styles.gridCard}>
                <Ionicons name="repeat-outline" size={20} color={colors.ink} />
                <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                  Subscriptions
                </AppText>
                <AppText weight="extraBold" style={{ fontSize: 17, marginTop: 2 }}>
                  {formatINR(insights.subscriptionTotal)}
                </AppText>
                <AppText style={{ color: colors.muted, fontSize: 12 }}>This month</AppText>
              </Card>

              <Card style={styles.gridCard}>
                <Ionicons name="sparkles-outline" size={20} color={colors.mintDeep} />
                <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>
                  Left to save
                </AppText>
                <AppText weight="extraBold" style={{ fontSize: 17, marginTop: 2, color: colors.mintDeep }}>
                  {formatINR(insights.moneyLeftToSave)}
                </AppText>
                <AppText style={{ color: colors.muted, fontSize: 12 }}>Available surplus</AppText>
              </Card>
            </View>

            <Card>
              <SectionHeader
                title="Spending Breakdown"
                subtitle="Actual spend vs monthly budget"
                actionLabel="Budgets"
                onAction={() => navigation.navigate('Budgets')}
              />
              {breakdown.length === 0 ? (
                <AppText style={{ color: colors.muted }}>
                  Add transactions or upload a PDF statement to see category bars.
                </AppText>
              ) : (
                breakdown.map((item) => {
                  const maxRef = item.monthlyLimit > 0 ? item.monthlyLimit : Math.max(actual.spent, 1);
                  return (
                    <View key={item.category} style={{ marginBottom: 14 }}>
                      <View style={styles.breakdownHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <CategoryBadge category={item.category} size={32} />
                          <AppText weight="bold">{item.category}</AppText>
                        </View>
                        <AppText
                          weight="bold"
                          style={{ color: item.overBudget ? colors.danger : colors.ink, fontSize: 13 }}
                        >
                          {formatINR(item.spent)}
                          {item.monthlyLimit > 0 ? ` / ${formatINR(item.monthlyLimit)}` : ''}
                        </AppText>
                      </View>
                      <ProgressBar ratio={item.spent / maxRef} over={item.overBudget} />
                    </View>
                  );
                })
              )}
            </Card>

            <Card>
              <SectionHeader
                title="Savings Goals"
                actionLabel="Manage"
                onAction={() => navigation.navigate('Budgets')}
              />
              {goals.length === 0 ? (
                <AppText style={{ color: colors.muted }}>
                  No savings goals yet. Tap Manage to create your first rupee target.
                </AppText>
              ) : (
                goals.map((g) => {
                  const pct = Math.min(100, Math.round((g.saved / Math.max(g.target, 1)) * 100));
                  return (
                    <View key={g.id} style={{ marginBottom: 12 }}>
                      <View style={styles.insightRow}>
                        <AppText weight="bold">{g.name}</AppText>
                        <AppText weight="bold" style={{ fontSize: 13 }}>
                          {formatINR(g.saved)} / {formatINR(g.target)} ({pct}%)
                        </AppText>
                      </View>
                      <ProgressBar ratio={g.saved / Math.max(g.target, 1)} />
                    </View>
                  );
                })
              )}
            </Card>

            <Card>
              <SectionHeader
                title="Recent Ledger"
                actionLabel="See all"
                onAction={() => navigation.navigate('Money')}
              />
              {recent.length === 0 ? (
                <AppText style={{ color: colors.muted }}>
                  No transactions recorded this month yet.
                </AppText>
              ) : (
                recent.slice(0, 6).map((tx, idx) => (
                  <View
                    key={tx.id}
                    style={[
                      styles.txRow,
                      idx < Math.min(recent.length, 6) - 1 && {
                        borderBottomWidth: 1,
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <CategoryBadge category={tx.category} size={38} />
                    <View style={{ flex: 1, marginHorizontal: 12 }}>
                      <AppText weight="bold">{tx.category}</AppText>
                      <AppText style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                        {tx.occurred_on}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </AppText>
                    </View>
                    <AppText
                      weight="extraBold"
                      style={{
                        fontSize: 15,
                        color: tx.kind === 'income' ? colors.mintDeep : colors.ink,
                      }}
                    >
                      {formatINR(tx.amount, { kind: tx.kind })}
                    </AppText>
                  </View>
                ))
              )}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, paddingBottom: 30 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroStatsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  heroStatTile: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
  },
  statLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  estimateBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 14,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  gridCard: {
    flex: 1,
    padding: 14,
  },
  breakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  insightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
});
