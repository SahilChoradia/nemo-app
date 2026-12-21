import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { apiFetch } from '../api/client';
import { Nemo } from '../components/Nemo';
import { AppText, Button, Card, Input } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthScreen() {
  const { colors } = useTheme();
  const setAuth = useAuthStore((s) => s.setAuth);

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const validate = () => {
    const cleanEmail = email.trim().toLowerCase();
    if (mode === 'signup' && !name.trim()) {
      return 'Please enter your name.';
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      return 'Please enter a valid email address.';
    }
    if (password.length < 8 || password.length > 12) {
      return 'Password must be 8 to 12 characters.';
    }
    return '';
  };

  const submit = async () => {
    setServerError('');
    const err = validate();
    setFieldError(err);
    if (err) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      return;
    }

    setBusy(true);
    try {
      const payload =
        mode === 'signup'
          ? { email: email.trim().toLowerCase(), password, name: name.trim() }
          : { email: email.trim().toLowerCase(), password };
      const res = await apiFetch(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await setAuth(res);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      setServerError(e.message || 'Could not sign in.');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <Nemo mood={busy ? 'thinking' : serverError ? 'alert' : 'idle'} size={108} />
            <AppText weight="extraBold" style={styles.heading}>
              {mode === 'login' ? 'Welcome back to Nemo' : 'Open your Nemo account'}
            </AppText>
            <AppText style={{ color: colors.muted, textAlign: 'center', marginTop: 4 }}>
              {mode === 'login'
                ? 'Sign in to check your rupee budgets and goals.'
                : 'Set up your personal finance workspace in seconds.'}
            </AppText>
          </View>

          <View
            style={[
              styles.segmented,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
            ]}
          >
            {[
              ['login', 'Log in'],
              ['signup', 'Create account'],
            ].map(([key, label]) => {
              const active = mode === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => {
                    setFieldError('');
                    setServerError('');
                    setMode(key);
                  }}
                  style={[
                    styles.segItem,
                    active && { backgroundColor: colors.card },
                  ]}
                >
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

          <Card>
            {mode === 'signup' ? (
              <Input
                label="Full name"
                placeholder="e.g. Aarav"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
              />
            ) : null}

            <Input
              label="Email address"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <Input
              label="Password (8–12 characters)"
              placeholder="8 to 12 characters"
              value={password}
              onChangeText={setPassword}
              maxLength={12}
              secureTextEntry
            />

            {fieldError ? (
              <AppText weight="semiBold" style={{ color: colors.danger, marginBottom: 8 }}>
                {fieldError}
              </AppText>
            ) : null}

            {serverError ? (
              <AppText weight="semiBold" style={{ color: colors.danger, marginBottom: 8 }}>
                {serverError}
              </AppText>
            ) : null}

            <Button
              title={mode === 'login' ? 'Log in securely' : 'Create account'}
              icon="lock-closed-outline"
              onPress={submit}
              loading={busy}
            />
          </Card>

          <View style={styles.trustRow}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.muted} />
            <AppText style={{ color: colors.muted, fontSize: 12 }}>
              Encrypted token storage · Scoped strictly to your account
            </AppText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    padding: 22,
    justifyContent: 'center',
  },
  heading: {
    fontSize: 24,
    marginTop: 8,
    textAlign: 'center',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 14,
  },
  segItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 4,
  },
});
