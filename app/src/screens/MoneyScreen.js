import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import { ALL_CATEGORIES } from '../constants/config';
import { StatementUploadCard } from '../components/StatementUploadCard';
import {
  AppText,
  Button,
  Card,
  CategoryBadge,
  Chip,
  Input,
  SectionHeader,
  StateView,
} from '../components/UI';
import { useTheme } from '../theme/useTheme';
import { formatINR } from '../utils/format';

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function MoneyScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();

  const [filterPeriod, setFilterPeriod] = useState('month');
  const [filterCategory, setFilterCategory] = useState('All');
  const [showUpload, setShowUpload] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [kind, setKind] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Groceries');
  const [occurredOn, setOccurredOn] = useState(todayIso());
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');

  const { data: transactions = [], isLoading, error, refetch } = useQuery({
    queryKey: ['transactions', filterPeriod, filterCategory],
    queryFn: () =>
      apiFetch(
        `/transactions?period=${encodeURIComponent(filterPeriod)}&category=${encodeURIComponent(filterCategory)}`
      ),
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['transactions'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      queryClient.invalidateQueries({ queryKey: ['budgets'] }),
    ]);
  };

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingId
        ? apiFetch(`/transactions/${editingId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : apiFetch('/transactions', {
            method: 'POST',
            body: JSON.stringify(payload),
          }),
    onSuccess: async () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      resetForm();
      await invalidateAll();
    },
    onError: (err) => setFormError(err.message || 'Could not save transaction.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiFetch(`/transactions/${id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      Haptics.selectionAsync().catch(() => {});
      await invalidateAll();
    },
  });

  const resetForm = () => {
    setEditingId(null);
    setKind('expense');
    setAmount('');
    setCategory('Groceries');
    setOccurredOn(todayIso());
    setNote('');
    setFormError('');
  };

  const startEdit = (tx) => {
    setEditingId(tx.id);
    setKind(tx.kind);
    setAmount(String(tx.amount));
    setCategory(tx.category);
    setOccurredOn(tx.occurred_on);
    setNote(tx.note || '');
    setFormError('');
  };

  const handleSubmit = () => {
    setFormError('');
    const num = Number(amount);
    if (!(num > 0)) {
      setFormError('Enter an amount greater than ₹0.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn.trim())) {
      setFormError('Date must be YYYY-MM-DD.');
      return;
    }
    saveMutation.mutate({
      kind,
      amount: num,
      category,
      occurred_on: occurredOn.trim(),
      note: note.trim() || undefined,
    });
  };

  const confirmDelete = (tx) => {
    Alert.alert('Delete transaction?', `${tx.category} (${formatINR(tx.amount)})`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteMutation.mutate(tx.id),
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.headerRow}>
          <View>
            <AppText style={{ color: colors.muted, fontSize: 12 }}>LEDGER & STATEMENTS</AppText>
            <AppText weight="extraBold" style={{ fontSize: 26 }}>
              Money
            </AppText>
          </View>
          <Button
            title={showUpload ? 'Close PDF' : 'Import PDF'}
            icon={showUpload ? 'close-outline' : 'document-attach-outline'}
            variant="secondary"
            onPress={() => setShowUpload((v) => !v)}
            style={{ paddingVertical: 9, paddingHorizontal: 14 }}
          />
        </View>

        {showUpload ? (
          <StatementUploadCard onConfirmed={() => setShowUpload(false)} />
        ) : null}

        <Card>
          <SectionHeader title={editingId ? 'Edit entry' : 'Record transaction'} />

          <View
            style={[
              styles.segmented,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
          >
            {[
              ['expense', 'Expense', 'arrow-up-circle-outline'],
              ['income', 'Income', 'arrow-down-circle-outline'],
            ].map(([val, label, icon]) => {
              const active = kind === val;
              return (
                <TouchableOpacity
                  key={val}
                  onPress={() => setKind(val)}
                  style={[styles.segBtn, active && { backgroundColor: colors.card }]}
                >
                  <Ionicons
                    name={icon}
                    size={16}
                    color={active ? (val === 'expense' ? colors.danger : colors.mintDeep) : colors.muted}
                  />
                  <AppText
                    weight="bold"
                    style={{ color: active ? colors.ink : colors.muted }}
                  >
                    {label}
                  </AppText>
                </TouchableOpacity>
              );
            })}
          </View>

          <Input
            label="Amount"
            prefix="₹"
            placeholder="e.g. 450"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />

          <AppText weight="semiBold" style={{ color: colors.muted, fontSize: 12, marginBottom: 6 }}>
            Category
          </AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            {ALL_CATEGORIES.map((c) => (
              <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </ScrollView>

          <Input
            label="Date (YYYY-MM-DD)"
            value={occurredOn}
            onChangeText={setOccurredOn}
            placeholder="2026-12-16"
          />

          <Input
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            placeholder="Merchant or short note"
          />

          {formError ? (
            <AppText weight="semiBold" style={{ color: colors.danger, marginBottom: 8 }}>
              {formError}
            </AppText>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {editingId ? (
              <Button title="Cancel" variant="secondary" onPress={resetForm} style={{ flex: 1 }} />
            ) : null}
            <Button
              title={editingId ? 'Update entry' : 'Save entry'}
              icon="checkmark-outline"
              onPress={handleSubmit}
              loading={saveMutation.isPending}
              style={{ flex: 2 }}
            />
          </View>
        </Card>

        <Card>
          <SectionHeader title="Filter ledger" />
          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            <Chip label="7 days" selected={filterPeriod === '7d'} onPress={() => setFilterPeriod('7d')} />
            <Chip
              label="This month"
              selected={filterPeriod === 'month'}
              onPress={() => setFilterPeriod('month')}
            />
            <Chip label="All" selected={filterPeriod === 'all'} onPress={() => setFilterPeriod('all')} />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {['All', ...ALL_CATEGORIES].map((cat) => (
              <Chip
                key={cat}
                label={cat}
                selected={filterCategory === cat}
                onPress={() => setFilterCategory(cat)}
              />
            ))}
          </ScrollView>
        </Card>

        <StateView
          loading={isLoading}
          error={error?.message}
          empty={!isLoading && !error && transactions.length === 0}
          emptyText="No transactions match this filter yet."
          onRetry={refetch}
        />

        {transactions.map((tx) => (
          <Card key={tx.id} style={{ paddingVertical: 14 }}>
            <View style={styles.txHeader}>
              <CategoryBadge category={tx.category} size={40} />
              <View style={{ flex: 1, marginHorizontal: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <AppText weight="bold" style={{ fontSize: 16 }}>
                    {tx.category}
                  </AppText>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 2,
                      borderRadius: 99,
                      backgroundColor: colors.inputBg,
                    }}
                  >
                    <AppText weight="semiBold" style={{ fontSize: 10, color: colors.muted }}>
                      {tx.source === 'statement' ? 'PDF' : 'Manual'}
                    </AppText>
                  </View>
                </View>
                <AppText style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                  {tx.occurred_on}
                  {tx.note ? ` · ${tx.note}` : ''}
                </AppText>
              </View>
              <AppText
                weight="extraBold"
                style={{
                  fontSize: 16,
                  color: tx.kind === 'income' ? colors.mintDeep : colors.ink,
                }}
              >
                {formatINR(tx.amount, { kind: tx.kind })}
              </AppText>
            </View>
            <View style={styles.txActions}>
              <TouchableOpacity
                onPress={() => startEdit(tx)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 18 }}
              >
                <Ionicons name="create-outline" size={15} color={colors.ink} />
                <AppText weight="bold" style={{ color: colors.ink, fontSize: 13 }}>
                  Edit
                </AppText>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => confirmDelete(tx)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                <Ionicons name="trash-outline" size={15} color={colors.danger} />
                <AppText weight="bold" style={{ color: colors.danger, fontSize: 13 }}>
                  Delete
                </AppText>
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, paddingBottom: 32 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  txHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  txActions: {
    flexDirection: 'row',
    marginTop: 10,
    justifyContent: 'flex-end',
  },
});
