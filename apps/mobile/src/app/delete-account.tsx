import { ApiError } from '@yes-broker/api-client';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { SecondaryButton, TextField } from '@/components/form';
import { colors, radius, spacing } from '@/theme';

/** Galti se na ho — "DELETE" likhna padta hai (web + phone dono pe same, popup ki zaroorat nahi) */
const DELETE_CONFIRM_WORD = 'DELETE';

const WHAT_HAPPENS = [
  'Your profile, name and mobile number are erased.',
  'All your listings and their photos are deleted.',
  'You are logged out on all your devices and stop getting notifications.',
  'Messages you already sent stay in the other person’s chat, shown as "Deleted account".',
  'If you log in again with the same number, you start a new, empty account.',
];

export default function DeleteAccountScreen() {
  const { api, signOut } = useAuth();
  const router = useRouter();
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const ready = confirm.trim().toUpperCase() === DELETE_CONFIRM_WORD;

  async function deleteAccount() {
    if (!ready) {
      setError(`Please type ${DELETE_CONFIRM_WORD} in the box above`);
      return;
    }
    setError(null);
    setDeleting(true);
    try {
      await api.deleteAccount();
      // Login screen pe (Stack.Protected) apne aap
      await signOut();
    } catch (e) {
      setDeleting(false);
      setError(
        e instanceof ApiError ? e.message : "Couldn't delete your account. Check your connection.",
      );
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: 'Delete account' }} />
      <Text style={styles.title} accessibilityRole="header">
        Delete your account?
      </Text>
      <Text style={styles.warning}>This can't be undone.</Text>
      <View style={styles.list}>
        {WHAT_HAPPENS.map((t) => (
          <View key={t} style={styles.bullet}>
            <Text style={styles.text}>•</Text>
            <Text style={[styles.text, { flex: 1 }]}>{t}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.muted}>
        Just want a break? You can log out instead, or mark your listings as sold or rented.
      </Text>

      <TextField
        label={`Type ${DELETE_CONFIRM_WORD} to confirm`}
        value={confirm}
        onChangeText={(t) => {
          setConfirm(t);
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder={DELETE_CONFIRM_WORD}
        error={error}
        onSubmitEditing={() => void deleteAccount()}
      />

      <Pressable
        onPress={() => void deleteAccount()}
        disabled={deleting}
        style={[styles.danger, (!ready || deleting) && styles.dangerDisabled]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready || deleting, busy: deleting }}
      >
        <Text style={styles.dangerText}>{deleting ? 'Deleting…' : 'Delete my account'}</Text>
      </Pressable>
      <SecondaryButton title="Cancel" onPress={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: {
    padding: spacing.lg,
    gap: spacing.lg,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  warning: { fontSize: 15, fontWeight: '600', color: colors.danger },
  list: { gap: spacing.sm },
  bullet: { flexDirection: 'row', gap: spacing.sm },
  text: { fontSize: 15, lineHeight: 22, color: colors.text },
  muted: { fontSize: 14, lineHeight: 20, color: colors.textMuted },
  danger: {
    backgroundColor: colors.danger,
    borderRadius: radius.pill,
    paddingVertical: 14,
    alignItems: 'center',
  },
  dangerDisabled: { opacity: 0.5 },
  dangerText: { color: colors.headerText, fontSize: 16, fontWeight: '600' },
});
