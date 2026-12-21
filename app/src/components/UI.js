import React from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/useTheme';
import { getCategoryMeta } from '../utils/format';
import { Nemo } from './Nemo';

export function Card({ children, style, hero = false }) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: hero ? colors.heroBg : colors.card,
          borderRadius: 22,
          padding: 18,
          borderWidth: 1,
          borderColor: hero ? colors.heroInner : colors.border,
          marginBottom: 14,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: isDark ? 0.25 : 0.06,
          shadowRadius: 14,
          elevation: 2,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function AppText({ children, style, weight = 'regular', ...rest }) {
  const { colors, fonts } = useTheme();
  const fontFamily = fonts[weight] || fonts.regular;
  return (
    <Text style={[{ color: colors.ink, fontFamily }, style]} {...rest}>
      {children}
    </Text>
  );
}

export function SectionHeader({ title, subtitle, actionLabel, onAction }) {
  const { colors } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flex: 1 }}>
        <AppText weight="extraBold" style={{ fontSize: 17 }}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText style={{ color: colors.muted, fontSize: 12, marginTop: 1 }}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <TouchableOpacity
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onAction();
          }}
          style={[
            styles.actionPill,
            { backgroundColor: colors.mintSoft, borderColor: colors.border },
          ]}
        >
          <AppText weight="bold" style={{ fontSize: 12, color: colors.ink }}>
            {actionLabel}
          </AppText>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export function CategoryBadge({ category, size = 38 }) {
  const { isDark, colors } = useTheme();
  const meta = getCategoryMeta(category);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: isDark ? colors.inputBg : meta.tint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons
        name={meta.icon}
        size={Math.round(size * 0.5)}
        color={isDark ? colors.mint : meta.iconColor}
      />
    </View>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  style,
}) {
  const { colors, fonts } = useTheme();
  const bg =
    variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
        ? colors.card
        : variant === 'dark'
          ? colors.heroBg
          : colors.mint;
  const textColor =
    variant === 'danger'
      ? '#FFFFFF'
      : variant === 'dark'
        ? colors.heroText
        : variant === 'secondary'
          ? colors.ink
          : '#12332B';

  return (
    <TouchableOpacity
      disabled={disabled || loading}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={[
        {
          backgroundColor: bg,
          paddingVertical: 14,
          paddingHorizontal: 18,
          borderRadius: 16,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: 8,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled || loading ? 0.55 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={17} color={textColor} /> : null}
          <Text style={{ color: textColor, fontFamily: fonts.bold, fontSize: 15 }}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

export function Input({ label, prefix, style, containerStyle, ...props }) {
  const { colors, fonts } = useTheme();
  return (
    <View style={[{ marginBottom: 12 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            color: colors.muted,
            fontFamily: fonts.semiBold,
            fontSize: 12,
            marginBottom: 5,
            letterSpacing: 0.2,
          }}
        >
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: colors.inputBg,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: 14,
        }}
      >
        {prefix ? (
          <Text
            style={{
              color: colors.muted,
              fontFamily: fonts.extraBold,
              fontSize: 16,
              marginRight: 6,
            }}
          >
            {prefix}
          </Text>
        ) : null}
        <TextInput
          placeholderTextColor={colors.muted}
          style={[
            {
              flex: 1,
              color: colors.ink,
              fontFamily: fonts.semiBold,
              fontSize: 15,
              paddingVertical: 12,
            },
            style,
          ]}
          {...props}
        />
      </View>
    </View>
  );
}

export function Chip({ label, selected, onPress, danger = false, icon, style }) {
  const { colors, fonts } = useTheme();
  const bg = selected ? (danger ? colors.danger : colors.mint) : colors.inputBg;
  const fg = selected ? (danger ? '#FFFFFF' : '#12332B') : colors.ink;
  return (
    <TouchableOpacity
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.();
      }}
      style={[
        {
          backgroundColor: bg,
          paddingHorizontal: 13,
          paddingVertical: 8,
          borderRadius: 99,
          borderWidth: 1,
          borderColor: selected ? bg : colors.border,
          marginRight: 8,
          marginBottom: 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={14} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: fonts.semiBold, fontSize: 13 }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

export function ProgressBar({ ratio, over = false, height = 9, trackColor }) {
  const { colors } = useTheme();
  const clamped = Math.max(0, Math.min(1, Number(ratio) || 0));
  return (
    <View
      style={{
        height,
        borderRadius: 99,
        backgroundColor: trackColor || colors.inputBg,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${clamped * 100}%`,
          borderRadius: 99,
          backgroundColor: over ? colors.danger : colors.mint,
        }}
      />
    </View>
  );
}

export function StateView({ loading, error, empty, emptyText, onRetry }) {
  const { colors, fonts } = useTheme();
  if (loading) {
    return (
      <Card style={styles.centerBox}>
        <Nemo mood="thinking" size={88} pose="jar" />
        <Text style={{ color: colors.ink, fontFamily: fonts.bold, fontSize: 15, marginTop: 8 }}>
          Loading your finances...
        </Text>
        <Text style={{ color: colors.muted, fontFamily: fonts.regular, fontSize: 12, marginTop: 3 }}>
          Fetching your latest rupee snapshot
        </Text>
      </Card>
    );
  }
  if (error) {
    return (
      <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
        <Ionicons name="alert-circle-outline" size={32} color={colors.danger} />
        <Text
          style={{
            color: colors.danger,
            fontFamily: fonts.bold,
            fontSize: 15,
            textAlign: 'center',
            marginTop: 8,
            marginBottom: 12,
          }}
        >
          {error}
        </Text>
        {onRetry ? <Button title="Try again" onPress={onRetry} /> : null}
      </Card>
    );
  }
  if (empty) {
    return (
      <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
        <Nemo mood="idle" size={90} />
        <Text
          style={{
            color: colors.muted,
            fontFamily: fonts.semiBold,
            textAlign: 'center',
            marginTop: 8,
          }}
        >
          {emptyText || 'Nothing here yet.'}
        </Text>
      </Card>
    );
  }
  return null;
}

export function CelebrationModal({ visible, title, subtitle, onClose }) {
  const { colors, fonts } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(12, 26, 22, 0.65)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: 24,
        }}
      >
        <Card style={{ width: '100%', alignItems: 'center', padding: 24 }}>
          <Nemo mood="celebrating" size={140} pose="jar" />
          <Text
            style={{
              color: colors.ink,
              fontFamily: fonts.extraBold,
              fontSize: 22,
              textAlign: 'center',
              marginTop: 10,
            }}
          >
            {title || 'Goal reached!'}
          </Text>
          <Text
            style={{
              color: colors.muted,
              fontFamily: fonts.regular,
              fontSize: 15,
              textAlign: 'center',
              marginTop: 8,
              marginBottom: 18,
            }}
          >
            {subtitle || 'Nemo is cheering for you!'}
          </Text>
          <Button title="Keep going" onPress={onClose} style={{ width: '100%' }} />
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  centerBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
  },
});
