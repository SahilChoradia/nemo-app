import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import { registerPushAndSyncReminders, syncLocalReminders } from '../services/notifications';
import { AppText, Button, Card, Chip, Input, SectionHeader, StateView } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';

export function SettingsScreen() {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const profile = useAuthStore((s) => s.profile);
  const setProfile = useAuthStore((s) => s.setProfile);
  const logout = useAuthStore((s) => s.logout);
  const themePref = useAuthStore((s) => s.themePreference);
  const setThemePreference = useAuthStore((s) => s.setThemePreference);

  const [name, setName] = useState(profile?.name || '');
  const [occupation, setOccupation] = useState(profile?.occupation || '');
  const [monthlyIncome, setMonthlyIncome] = useState(String(profile?.monthly_income || 0));
  const [savings, setSavings] = useState(String(profile?.savings || 0));
  const [debt, setDebt] = useState(String(profile?.debt || 0));
  const [profileMsg, setProfileMsg] = useState('');

  const prefsQuery = useQuery({
    queryKey: ['notification-prefs'],
    queryFn: () => apiFetch('/notifications/prefs'),
  });

  const convsQuery = useQuery({
    queryKey: ['conversations'],
    queryFn: () => apiFetch('/conversations'),
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setOccupation(profile.occupation || '');
      setMonthlyIncome(String(profile.monthly_income || 0));
      setSavings(String(profile.savings || 0));
      setDebt(String(profile.debt || 0));
    }
  }, [profile]);

  const saveProfileMutation = useMutation({
    mutationFn: (payload) =>
      apiFetch('/profile', { method: 'PUT', body: JSON.stringify(payload) }),
    onSuccess: async (updated) => {
      setProfile(updated);
      setProfileMsg('Profile saved.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err) => setProfileMsg(err.message || 'Could not update profile.'),
  });

  const updatePrefMutation = useMutation({
    mutationFn: (patch) =>
      apiFetch('/notifications/prefs', { method: 'PUT', body: JSON.stringify(patch) }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(['notification-prefs'], updated);
      await syncLocalReminders(updated);
      await registerPushAndSyncReminders(updated);
    },
  });

  const clearChatsMutation = useMutation({
    mutationFn: () => apiFetch('/conversations', { method: 'DELETE' }),
    onSuccess: async () => {
      Haptics.selectionAsync().catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      await queryClient.invalidateQueries({ queryKey: ['conversation-messages'] });
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => apiFetch('/auth/account', { method: 'DELETE' }),
    onSuccess: async () => {
      await queryClient.clear();
      await logout();
    },
  });

  const prefs = prefsQuery.data || {
    budget_reminders: true,
    goal_reminders: true,
    spending_limit_alerts: true,
    monthly_summary: true,
  };

  const toggleItems = [
    ['budget_reminders', 'Budget reminders'],
    ['goal_reminders', 'Goal reminders'],
    ['spending_limit_alerts', 'Spending-limit alerts'],
    ['monthly_summary', 'Monthly summary'],
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <AppText style={{ color: colors.muted, fontSize: 12 }}>ACCOUNT & PREFERENCES</AppText>
        <AppText weight="extraBold" style={{ fontSize: 26, marginBottom: 14 }}>
          Settings
        </AppText>

        <Card>
          <SectionHeader title="Appearance" />
          <View style={{ flexDirection: 'row' }}>
            {['system', 'light', 'dark'].map((mode) => (
              <Chip
                key={mode}
                label={mode[0].toUpperCase() + mode.slice(1)}
                selected={themePref === mode}
                onPress={() => setThemePreference(mode)}
              />
            ))}
          </View>
        </Card>

        <Card>
          <SectionHeader title="Financial Profile" />
          <Input label="Name" value={name} onChangeText={setName} />
          <Input label="Occupation" value={occupation} onChangeText={setOccupation} />
          <Input
            label="Monthly income"
            prefix="₹"
            value={monthlyIncome}
            onChangeText={setMonthlyIncome}
            keyboardType="decimal-pad"
          />
          <Input
            label="Savings"
            prefix="₹"
            value={savings}
            onChangeText={setSavings}
            keyboardType="decimal-pad"
          />
          <Input
            label="Total debt"
            prefix="₹"
            value={debt}
            onChangeText={setDebt}
            keyboardType="decimal-pad"
          />
          {profileMsg ? (
            <AppText style={{ color: colors.mintDeep, marginBottom: 8 }}>{profileMsg}</AppText>
          ) : null}
          <Button
            title="Save profile"
            icon="checkmark-outline"
            loading={saveProfileMutation.isPending}
            onPress={() =>
              saveProfileMutation.mutate({
                name: name.trim() || undefined,
                occupation: occupation.trim(),
                monthly_income: Number(monthlyIncome) || 0,
                savings: Number(savings) || 0,
                debt: Number(debt) || 0,
              })
            }
          />
        </Card>

        <Card>
          <SectionHeader title="Notifications" />
          <StateView
            loading={prefsQuery.isLoading}
            error={prefsQuery.error?.message}
            onRetry={prefsQuery.refetch}
          />
          {!prefsQuery.isLoading && !prefsQuery.error
            ? toggleItems.map(([key, label]) => (
                <View key={key} style={styles.toggleRow}>
                  <AppText weight="semiBold">{label}</AppText>
                  <Switch
                    value={Boolean(prefs[key])}
                    trackColor={{ true: colors.mint, false: colors.border }}
                    onValueChange={(val) => updatePrefMutation.mutate({ [key]: val })}
                  />
                </View>
              ))
            : null}
        </Card>

        <Card>
          <SectionHeader title={`Conversation History (${(convsQuery.data || []).length})`} />
          <Button
            title="Delete all conversations"
            icon="trash-outline"
            variant="secondary"
            loading={clearChatsMutation.isPending}
            onPress={() =>
              Alert.alert('Clear Nemo chat history?', 'This permanently removes all saved chats.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete all',
                  style: 'destructive',
                  onPress: () => clearChatsMutation.mutate(),
                },
              ])
            }
          />
        </Card>

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.mintDeep} />
            <AppText weight="extraBold" style={{ fontSize: 17 }}>
              Privacy & Security
            </AppText>
          </View>
          <AppText style={{ color: colors.muted, lineHeight: 20 }}>
            Your session token is stored in SecureStore on this device. All queries are strictly scoped to your account, AI keys stay on the server, and Nemo only uses your stored rupee figures.
          </AppText>
        </Card>

        <Button
          title="Log out"
          icon="log-out-outline"
          variant="secondary"
          onPress={async () => {
            await queryClient.clear();
            await logout();
          }}
          style={{ marginBottom: 12 }}
        />

        <Button
          title="Delete account"
          icon="person-remove-outline"
          variant="danger"
          loading={deleteAccountMutation.isPending}
          onPress={() =>
            Alert.alert(
              'Delete your account?',
              'This permanently removes your profile, transactions, budgets, goals, and chats.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete account',
                  style: 'destructive',
                  onPress: () => deleteAccountMutation.mutate(),
                },
              ]
            )
          }
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, paddingBottom: 40 },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
});
