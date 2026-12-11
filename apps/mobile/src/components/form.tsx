import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, radius, spacing } from '@/theme';

/** Galti ka message — hamesha usi field / chips ke theek neeche, ek hi style (icon + laal text) */
export function FieldError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View
      style={styles.errorRow}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="alert-circle" size={15} color={colors.danger} />
      <Text style={styles.error}>{message}</Text>
    </View>
  );
}

/**
 * Text input + label + error. Error ho to label aur neeche ki line laal, message input ke theek neeche.
 * Focus pe line moti — web pe browser ka neela box nahi (har device pe ek jaisa dikhe).
 */
export function TextField({
  label,
  prefix,
  error,
  onFocus,
  onBlur,
  ...input
}: TextInputProps & { label: string; prefix?: string; error?: string | null }) {
  const [focused, setFocused] = useState(false);
  const lineColor = error ? colors.danger : focused ? colors.primary : colors.border;
  return (
    <View style={styles.field}>
      <Text style={[styles.label, error ? { color: colors.danger } : null]}>{label}</Text>
      <View
        style={[styles.inputWrap, { borderColor: lineColor }, focused && { borderBottomWidth: 2 }]}
      >
        {prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          accessibilityLabel={label}
          aria-invalid={!!error}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...input}
        />
      </View>
      <FieldError message={error} />
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { opacity: inactive ? 0.6 : pressed ? 0.85 : 1 }]}
    >
      {loading ? (
        <ActivityIndicator color={colors.headerText} />
      ) : (
        <Text style={styles.buttonText}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs + 2 },
  label: { fontSize: 14, color: colors.textMuted, fontWeight: '500' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1.5,
    minHeight: 44,
  },
  prefix: { fontSize: 18, color: colors.text, marginRight: spacing.sm },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 18,
    paddingVertical: spacing.sm,
    color: colors.text,
    // Web: browser ka focus box hatao — focus neeche ki moti line se dikhta hai
    ...(Platform.OS === 'web' && { outlineStyle: 'none' as never }),
  },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  error: { color: colors.danger, fontSize: 13, flexShrink: 1 },
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  buttonText: { color: colors.headerText, fontSize: 16, fontWeight: '600' },
});

/** Outline wala button — ek screen pe Primary ke saath doosra kaam (Call, Meri location…) */
export function SecondaryButton({
  title,
  onPress,
  loading,
  icon,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [secondary.button, pressed && { backgroundColor: colors.mint }]}
    >
      {loading ? <ActivityIndicator color={colors.primary} /> : icon}
      <Text style={secondary.text}>{title}</Text>
    </Pressable>
  );
}

/** "Negotiable", "Corner plot" jaise on/off */
export function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={secondary.switchRow}>
      <Text style={secondary.switchLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary, false: '#D1D7DB' }}
        thumbColor={colors.surface}
        accessibilityLabel={label}
      />
    </View>
  );
}

const secondary = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: radius.pill,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  text: { color: colors.primary, fontSize: 15, fontWeight: '600' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  switchLabel: { fontSize: 15, color: colors.text },
});
