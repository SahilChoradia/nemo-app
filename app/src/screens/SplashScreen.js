import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Nemo } from '../components/Nemo';
import { AppText, Button, Card } from '../components/UI';
import { useAuthStore } from '../store/useAuthStore';
import { useTheme } from '../theme/useTheme';

const HIGHLIGHTS = [
  { icon: 'wallet-outline', label: 'Rupee-first budgets & tracking' },
  { icon: 'document-text-outline', label: 'Smart PDF statement reader' },
  { icon: 'shield-checkmark-outline', label: 'Private & grounded AI insights' },
];

export function SplashScreen() {
  const { colors } = useTheme();
  const completeSplash = useAuthStore((s) => s.completeSplash);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.brandRow}>
        <View style={[styles.logoBadge, { backgroundColor: colors.heroBg }]}>
          <AppText weight="extraBold" style={{ color: colors.mint, fontSize: 16 }}>
            ₹
          </AppText>
        </View>
        <AppText weight="extraBold" style={{ fontSize: 18 }}>
          Nemo Finance
        </AppText>
      </View>

      <View style={styles.center}>
        <Nemo mood="idle" size={160} pose="wave" />
        <AppText weight="extraBold" style={styles.title}>
          Calm clarity for every rupee
        </AppText>
        <AppText style={[styles.tagline, { color: colors.muted }]}>
          Track cashflow, manage monthly budgets, and get honest insights from your own numbers.
        </AppText>

        <Card style={{ width: '100%', marginTop: 22, paddingVertical: 14 }}>
          {HIGHLIGHTS.map((item, idx) => (
            <View
              key={item.label}
              style={[
                styles.highlightRow,
                idx < HIGHLIGHTS.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.border,
                },
              ]}
            >
              <View style={[styles.iconBox, { backgroundColor: colors.mintSoft }]}>
                <Ionicons name={item.icon} size={18} color={colors.ink} />
              </View>
              <AppText weight="semiBold" style={{ fontSize: 14 }}>
                {item.label}
              </AppText>
            </View>
          ))}
        </Card>
      </View>

      <Button
        title="Get started"
        icon="arrow-forward"
        onPress={completeSplash}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 22,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 30,
    marginTop: 14,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 8,
  },
  highlightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
