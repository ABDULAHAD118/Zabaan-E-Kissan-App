import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StatusBar,
  StyleProp,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from '@/components/ThemedText';
import { useColorScheme } from '@/hooks/useColorScheme';
import { Colors } from '@/constants/Colors';
import { radius, spacing } from '@/utils/styles';

/** Room the floating tab bar takes at the bottom; tab screens pad their scroll content by this. */
export const TAB_BAR_SPACE = 110;

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const useColors = () => {
  const scheme = useColorScheme() ?? 'light';
  return { c: Colors[scheme], scheme };
};

/** Status bar that matches the cream/dark background. */
export function ThemedStatusBar() {
  const { c, scheme } = useColors();
  return <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={c.background} />;
}

export function IconCircle({ name, size = 40, bg, color }: { name: IconName; size?: number; bg?: string; color?: string }) {
  const { c } = useColors();
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg ?? c.highlight, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={Math.round(size * 0.5)} color={color ?? c.primary} />
    </View>
  );
}

export function ScreenHeader({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack?: () => void; right?: React.ReactNode }) {
  const { c } = useColors();
  return (
    <View style={{ paddingTop: 56, paddingHorizontal: spacing.md, paddingBottom: 12, backgroundColor: c.background, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <ThemedStatusBar />
      {onBack && (
        <TouchableOpacity onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="arrow-back" size={22} color={c.text} />
        </TouchableOpacity>
      )}
      <View style={{ flex: 1 }}>
        {subtitle ? <ThemedText style={{ fontSize: 13, color: c.textSecondary }}>{subtitle}</ThemedText> : null}
        <ThemedText style={{ fontSize: 24, fontWeight: '700', color: c.text }} numberOfLines={1}>{title}</ThemedText>
      </View>
      {right}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { c } = useColors();
  const base: ViewStyle = { backgroundColor: c.card, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, padding: spacing.md, marginBottom: 12 };
  if (onPress) {
    return <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={[base, style]}>{children}</TouchableOpacity>;
  }
  return <View style={[base, style]}>{children}</View>;
}

export function AppButton({ label, icon, onPress, variant = 'primary', loading, disabled, style }: {
  label: string; icon?: IconName; onPress?: () => void; variant?: 'primary' | 'accent' | 'secondary' | 'outline' | 'danger';
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const { c } = useColors();
  const palette = {
    primary: { bg: c.primary, fg: c.buttonText, border: c.primary },
    accent: { bg: c.accent, fg: c.onAccent, border: c.accent },
    secondary: { bg: c.buttonSecondary, fg: c.buttonSecondaryText, border: c.buttonSecondary },
    outline: { bg: 'transparent', fg: c.primary, border: c.primary },
    danger: { bg: c.errorSoft, fg: c.onErrorSoft, border: c.errorSoft },
  }[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      style={[{ minHeight: 52, borderRadius: radius.md, backgroundColor: palette.bg, borderWidth: 1.5, borderColor: palette.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18, opacity: disabled ? 0.5 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={palette.fg} /> : icon ? <Ionicons name={icon} size={20} color={palette.fg} /> : null}
      <ThemedText style={{ color: palette.fg, fontSize: 16, fontWeight: '600' }}>{label}</ThemedText>
    </TouchableOpacity>
  );
}

export function Chip({ label, icon, active, onPress, onClear }: { label: string; icon?: IconName; active?: boolean; onPress?: () => void; onClear?: () => void }) {
  const { c } = useColors();
  const fg = active ? c.buttonText : c.text;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.75}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: active ? c.primary : c.surface, borderWidth: 1, borderColor: active ? c.primary : c.border, marginRight: 8 }}
    >
      {icon && <Ionicons name={icon} size={16} color={active ? fg : c.primary} />}
      <ThemedText style={{ fontSize: 14, fontWeight: '500', color: fg }}>{label}</ThemedText>
      {active && onClear && (
        <Pressable onPress={onClear} hitSlop={10} accessibilityLabel="Clear">
          <Ionicons name="close-circle" size={16} color={fg} />
        </Pressable>
      )}
      {!active && onPress && <Ionicons name="chevron-down" size={14} color={c.textSecondary} />}
    </TouchableOpacity>
  );
}

export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: 'success' | 'error' | 'warning' | 'neutral'; icon?: IconName }) {
  const { c } = useColors();
  const t = {
    success: [c.successSoft, c.onSuccessSoft],
    error: [c.errorSoft, c.onErrorSoft],
    warning: [c.warningSoft, c.onWarningSoft],
    neutral: [c.surfaceVariant, c.textSecondary],
  }[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: t[0], paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill }}>
      {icon && <Ionicons name={icon} size={12} color={t[1]} />}
      <ThemedText style={{ fontSize: 12, fontWeight: '600', color: t[1] }}>{label}</ThemedText>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 10 }}>
      <ThemedText style={{ fontSize: 17, fontWeight: '700', color: c.text }}>{title}</ThemedText>
      {action && <TouchableOpacity onPress={onAction} hitSlop={10}><ThemedText style={{ fontSize: 14, fontWeight: '600', color: c.primary }}>{action}</ThemedText></TouchableOpacity>}
    </View>
  );
}

export function EmptyState({ icon, title, message, children }: { icon: IconName; title: string; message?: string; children?: React.ReactNode }) {
  const { c } = useColors();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 }}>
      <IconCircle name={icon} size={72} />
      <ThemedText style={{ fontSize: 17, fontWeight: '600', color: c.text, marginTop: 16, textAlign: 'center' }}>{title}</ThemedText>
      {message ? <ThemedText style={{ fontSize: 14, color: c.textSecondary, marginTop: 6, textAlign: 'center' }}>{message}</ThemedText> : null}
      {children ? <View style={{ marginTop: 16, alignSelf: 'stretch' }}>{children}</View> : null}
    </View>
  );
}

/** Bottom sheet built on Modal: tap outside or the close button to dismiss. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const { c } = useColors();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={() => {}} style={{ backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: spacing.md, paddingBottom: 32, paddingTop: 10, maxHeight: '80%' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: c.border, marginBottom: 12 }} />
          {title && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <ThemedText style={{ fontSize: 18, fontWeight: '700', color: c.text }}>{title}</ThemedText>
              <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={c.textSecondary} /></TouchableOpacity>
            </View>
          )}
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
