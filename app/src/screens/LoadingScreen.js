import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Nemo } from '../components/Nemo';
import { FONTS, useTheme } from '../theme/useTheme';

const STATUS_MESSAGES = [
  'Securing your rupee workspace...',
  'Syncing your budgets and goals...',
  'Getting Nemo ready...',
];

export function LoadingScreen({ fontsLoaded = false, hasToken = false }) {
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);
  const [msgIndex, setMsgIndex] = useState(0);

  const halo = useSharedValue(0);
  const floatA = useSharedValue(0);
  const floatB = useSharedValue(0);
  const barProgress = useSharedValue(0.12);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });

    const msgTimer = setInterval(() => {
      setMsgIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
    }, 950);

    return () => {
      mounted = false;
      clearInterval(msgTimer);
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(halo);
      cancelAnimation(floatA);
      cancelAnimation(floatB);
      cancelAnimation(barProgress);
      halo.value = 0.5;
      floatA.value = 0;
      floatB.value = 0;
      barProgress.value = 0.85;
      return;
    }

    halo.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    floatA.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 1400, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1400, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    floatB.value = withDelay(
      350,
      withRepeat(
        withSequence(
          withTiming(-9, { duration: 1550, easing: Easing.inOut(Easing.sin) }),
          withTiming(0, { duration: 1550, easing: Easing.inOut(Easing.sin) })
        ),
        -1,
        false
      )
    );

    barProgress.value = withTiming(1, {
      duration: 1450,
      easing: Easing.out(Easing.cubic),
    });

    return () => {
      cancelAnimation(halo);
      cancelAnimation(floatA);
      cancelAnimation(floatB);
      cancelAnimation(barProgress);
    };
  }, [reduceMotion, halo, floatA, floatB, barProgress]);

  const haloStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.92 + halo.value * 0.16 }],
    opacity: 0.28 + halo.value * 0.25,
  }));

  const chipAStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatA.value }],
  }));

  const chipBStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatB.value }],
  }));

  const barStyle = useAnimatedStyle(() => ({
    width: `${Math.round(barProgress.value * 100)}%`,
  }));

  const boldFont = fontsLoaded ? FONTS.extraBold : undefined;
  const bodyFont = fontsLoaded ? FONTS.semiBold : undefined;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <View style={styles.brandRow}>
        <View style={[styles.logoBadge, { backgroundColor: colors.heroBg }]}>
          <Text style={[styles.logoSymbol, { color: colors.mint, fontFamily: boldFont }]}>
            ₹
          </Text>
        </View>
        <Text style={[styles.brandName, { color: colors.ink, fontFamily: boldFont }]}>
          Nemo Finance
        </Text>
      </View>

      <View style={styles.sceneCenter}>
        <View style={styles.stageBox}>
          <Animated.View
            style={[
              styles.haloRing,
              { backgroundColor: colors.mintSoft, borderColor: colors.mint },
              haloStyle,
            ]}
          />

          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.duration(400)}
            style={[
              styles.floatingTile,
              styles.tileLeft,
              { backgroundColor: colors.card, borderColor: colors.border },
              chipAStyle,
            ]}
          >
            <View style={[styles.tileIcon, { backgroundColor: colors.mintSoft }]}>
              <Text style={{ color: colors.mintDeep, fontWeight: '800', fontSize: 15 }}>₹</Text>
            </View>
            <Text style={[styles.tileText, { color: colors.ink, fontFamily: bodyFont }]}>
              Rupee Ledger
            </Text>
          </Animated.View>

          <Animated.View
            entering={reduceMotion ? undefined : FadeIn.delay(150).duration(400)}
            style={[
              styles.floatingTile,
              styles.tileRight,
              { backgroundColor: colors.heroBg, borderColor: colors.heroInner },
              chipBStyle,
            ]}
          >
            <Ionicons name="shield-checkmark" size={16} color={colors.mint} />
            <Text style={[styles.tileText, { color: colors.heroText, fontFamily: bodyFont }]}>
              Protected
            </Text>
          </Animated.View>

          <Nemo mood="idle" size={148} pose="jar" />
        </View>

        <Text style={[styles.headline, { color: colors.ink, fontFamily: boldFont }]}>
          {hasToken ? 'Opening your finances' : 'Preparing Nemo'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.muted, fontFamily: bodyFont }]}>
          {STATUS_MESSAGES[msgIndex]}
        </Text>
      </View>

      <View style={styles.footer}>
        <View
          style={[
            styles.progressTrack,
            { backgroundColor: colors.inputBg, borderColor: colors.border },
          ]}
        >
          <Animated.View
            style={[styles.progressFill, { backgroundColor: colors.mint }, barStyle]}
          />
        </View>
        <Text style={[styles.footerHint, { color: colors.muted, fontFamily: bodyFont }]}>
          Personal Finance Companion
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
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
  logoSymbol: {
    fontSize: 17,
    fontWeight: '800',
  },
  brandName: {
    fontSize: 18,
    fontWeight: '800',
  },
  sceneCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageBox: {
    width: 280,
    height: 230,
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloRing: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 120,
    borderWidth: 2,
  },
  floatingTile: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    elevation: 2,
  },
  tileLeft: {
    top: 16,
    left: 4,
  },
  tileRight: {
    bottom: 24,
    right: 4,
  },
  tileIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: {
    fontSize: 12,
    fontWeight: '700',
  },
  headline: {
    fontSize: 25,
    fontWeight: '800',
    marginTop: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 6,
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    paddingBottom: 8,
  },
  progressTrack: {
    width: '100%',
    height: 8,
    borderRadius: 99,
    borderWidth: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  footerHint: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 10,
  },
});
