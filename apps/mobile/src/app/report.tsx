import Ionicons from '@expo/vector-icons/Ionicons';
import { ApiError } from '@yes-broker/api-client';
import {
  createReportSchema,
  LISTING_REPORT_REASONS,
  REPORT_DETAILS_MAX,
  REPORT_REASON_LABELS,
  USER_REPORT_REASONS,
  type ReportReason,
} from '@yes-broker/schemas';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { ChoiceChips } from '@/components/choice-chips';
import { FieldError, PrimaryButton, SecondaryButton, TextField } from '@/components/form';
import { colors, spacing } from '@/theme';

/**
 * Report: `/report?listingId=…` (listing) ya `/report?conversationId=…` (chat ka doosra member).
 * Server khud tay karta hai kiske khilaaf hai — app user id nahi bhejti.
 */
export default function ReportScreen() {
  const { listingId, conversationId } = useLocalSearchParams<{
    listingId?: string;
    conversationId?: string;
  }>();
  const { api } = useAuth();
  const router = useRouter();
  const isListing = !!listingId;
  const reasons = isListing ? LISTING_REPORT_REASONS : USER_REPORT_REASONS;

  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [errors, setErrors] = useState<{ reason?: string; details?: string }>({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const title = isListing ? 'Report listing' : 'Report user';

  async function submit() {
    const input = isListing
      ? { target: 'listing' as const, listingId, reason, details: details || undefined }
      : { target: 'user' as const, conversationId, reason, details: details || undefined };
    const parsed = createReportSchema.safeParse(input);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'reason' && !next.reason) next.reason = 'Choose a reason';
        if (field === 'details' && !next.details) next.details = issue.message;
      }
      setErrors(next);
      if (next.reason || next.details) return;
      setFailure('Something went wrong. Please go back and try again.');
      return;
    }
    setErrors({});
    setFailure(null);
    setSending(true);
    try {
      const res = await api.report(parsed.data);
      setDone(res.message);
    } catch (e) {
      setFailure(
        e instanceof ApiError ? e.message : "Couldn't send the report. Check your connection.",
      );
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <View style={[styles.screen, styles.doneWrap]}>
        <Stack.Screen options={{ title }} />
        <Ionicons name="checkmark-circle" size={56} color={colors.primary} />
        <Text style={styles.doneTitle} accessibilityRole="header">
          Report sent
        </Text>
        <Text style={styles.doneText}>{done}</Text>
        <PrimaryButton title="Done" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title }} />
      <Text style={styles.intro}>
        {isListing
          ? "What's wrong with this listing? The poster won't know who reported it."
          : "What's wrong? They won't know you reported them. You can keep or leave the chat."}
      </Text>

      <View style={styles.field}>
        <Text style={styles.label}>Reason</Text>
        <ChoiceChips
          label="Reason"
          options={reasons.map((r) => ({ value: r, label: REPORT_REASON_LABELS[r] }))}
          value={reason}
          onChange={(r) => {
            setReason(r);
            setErrors((e) => ({ ...e, reason: undefined }));
          }}
        />
        <FieldError message={errors.reason} />
      </View>

      <TextField
        label={reason === 'other' ? 'Details' : 'Details (optional)'}
        value={details}
        onChangeText={(t) => {
          setDetails(t);
          setErrors((e) => ({ ...e, details: undefined }));
        }}
        placeholder="Tell us more"
        multiline
        maxLength={REPORT_DETAILS_MAX}
        error={errors.details}
      />

      {failure && (
        <Text style={styles.failure} accessibilityRole="alert">
          {failure}
        </Text>
      )}
      <PrimaryButton title="Send report" onPress={() => void submit()} loading={sending} />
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
  intro: { fontSize: 15, lineHeight: 22, color: colors.textMuted },
  field: { gap: spacing.sm },
  label: { fontSize: 14, color: colors.textMuted, fontWeight: '500' },
  failure: { color: colors.danger, fontSize: 14 },
  doneWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  doneTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
  doneText: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.textMuted,
    textAlign: 'center',
    maxWidth: 420,
  },
});
