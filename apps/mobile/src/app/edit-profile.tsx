import { ApiError } from '@yes-broker/api-client';
import { USER_ROLE_LABELS, USER_ROLES, type UserRole } from '@yes-broker/schemas';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth, useSession } from '@/auth/auth-context';
import { ChoiceChips } from '@/components/choice-chips';
import { PrimaryButton, TextField } from '@/components/form';
import { colors, spacing } from '@/theme';

/** Naam, role (Owner / Broker / Builder / Buyer) aur company */
export default function EditProfileScreen() {
  const router = useRouter();
  const { api, updateUser } = useAuth();
  const { user } = useSession();
  const [name, setName] = useState(user.name ?? '');
  const [role, setRole] = useState<UserRole | null>(user.role);
  const [company, setCompany] = useState(user.companyName ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasCompany = role === 'broker' || role === 'builder';

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.updateMe({
        name,
        ...(role && { role }),
        ...(hasCompany && company.trim() && { companyName: company.trim() }),
      });
      updateUser(updated);
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save your profile");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <TextField
        label="Name"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        placeholder="Ramesh Kumar"
      />
      <View style={{ gap: 10 }}>
        <Text style={styles.label}>I am a</Text>
        <ChoiceChips
          label="Role"
          options={USER_ROLES.map((r) => ({ value: r, label: USER_ROLE_LABELS[r] }))}
          value={role}
          onChange={setRole}
        />
      </View>
      {hasCompany && (
        <TextField
          label="Company name"
          value={company}
          onChangeText={setCompany}
          placeholder="Kumar Realty"
        />
      )}
      {error && <Text style={styles.error}>{error}</Text>}
      <PrimaryButton
        title="Save"
        onPress={() => void save()}
        loading={saving}
        disabled={name.trim().length < 2}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.xl, gap: spacing.xl, backgroundColor: colors.surface, flexGrow: 1 },
  label: { fontSize: 14, color: colors.textMuted, fontWeight: '500' },
  error: { color: colors.danger, fontSize: 14 },
});
