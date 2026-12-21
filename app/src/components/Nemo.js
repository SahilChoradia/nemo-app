import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../theme/useTheme';

const WAVE_IMG = require('../../assets/nemo-wave.png');
const JAR_IMG = require('../../assets/nemo-jar.png');

/**
 * Reusable Nemo mascot using squash-and-stretch motion (no rotation).
 * mood: 'idle' | 'thinking' | 'listening' | 'celebrating' | 'alert'
 */
export function Nemo({ mood = 'idle', size = 132, pose }) {
  const { colors } = useTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  const progress = useSharedValue(0);
  const ringPulse = useSharedValue(0);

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
    return () => {
      mounted = false;
      sub?.remove?.();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(progress);
      cancelAnimation(ringPulse);
      progress.value = 0;
      ringPulse.value = 0;
      return;
    }

    const durationMap = {
      idle: 1350,
      thinking: 380,
      listening: 750,
      celebrating: 320,
      alert: 520,
    };
    const ms = durationMap[mood] || 1350;

    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: ms, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );

    if (mood === 'listening') {
      ringPulse.value = withRepeat(
        withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }),
        -1,
        false
      );
    } else {
      cancelAnimation(ringPulse);
      ringPulse.value = 0;
    }

    return () => {
      cancelAnimation(progress);
      cancelAnimation(ringPulse);
    };
  }, [mood, reduceMotion, progress, ringPulse]);

  const animStyle = useAnimatedStyle(() => {
    const p = progress.value;
    let jump = -4;
    let sx = 1.02;
    let sy = 0.98;

    if (mood === 'thinking') {
      jump = -11;
      sx = 1.07;
      sy = 0.93;
    } else if (mood === 'celebrating') {
      jump = -18;
      sx = 1.1;
      sy = 0.9;
    } else if (mood === 'alert') {
      jump = -6;
      sx = 1.05;
      sy = 0.95;
    } else if (mood === 'listening') {
      jump = -7;
      sx = 1.04;
      sy = 0.96;
    }

    return {
      transform: [
        { translateY: p * jump },
        { scaleX: 1 + p * (sx - 1) },
        { scaleY: 1 + p * (sy - 1) },
      ],
    };
  });

  const shadowStyle = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      transform: [{ scaleX: 1 - p * 0.14 }],
      opacity: 0.22 - p * 0.08,
    };
  });

  const ringStyle = useAnimatedStyle(() => {
    const p = ringPulse.value;
    return {
      transform: [{ scale: 0.92 + p * 0.48 }],
      opacity: mood === 'listening' ? 0.65 * (1 - p) : 0,
    };
  });

  const resolvedPose = pose || (mood === 'celebrating' ? 'jar' : 'wave');
  const source = resolvedPose === 'jar' ? JAR_IMG : WAVE_IMG;
  const ringColor = mood === 'alert' ? colors.danger : colors.mint;

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size + 24,
          height: size + 16,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {mood === 'listening' && (
          <Animated.View
            style={[
              {
                position: 'absolute',
                width: size * 0.95,
                height: size * 0.95,
                borderRadius: size,
                borderWidth: 3,
                borderColor: ringColor,
                backgroundColor: colors.mintSoft,
              },
              ringStyle,
            ]}
          />
        )}
        <Animated.Image
          source={source}
          style={[{ width: size, height: size, resizeMode: 'contain' }, animStyle]}
        />
      </View>
      <Animated.View
        style={[
          {
            width: size * 0.56,
            height: 10,
            borderRadius: 99,
            backgroundColor: colors.shadow,
            marginTop: -6,
          },
          shadowStyle,
        ]}
      />
    </View>
  );
}
