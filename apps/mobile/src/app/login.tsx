import { ApiError } from '@yes-broker/api-client';
import { indianPhoneSchema } from '@yes-broker/schemas';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/auth/auth-context';
import { PrimaryButton, TextField } from '@/components/form';
import { DEV_OTP_HINT } from '@/config';
import { LegalConsentNote } from '@/components/legal-links';
import { colors, spacing } from '@/theme';

type Step = 'phone' | 'otp' | 'name';

const errorMessage = (e: unknown) =>
  e instanceof ApiError ? e.message : "Couldn't reach the server. Is the API running?";

export default function LoginScreen() {
  const { api, signIn, updateUser } = useAuth();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<Awaited<ReturnType<typeof api.verifyOtp>> | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setError(null);
    setLoading(true);
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const requestOtp = () =>
    run(async () => {
      // Wahi rule jo server pe hai (@yes-broker/schemas) — galat number pe request hi nahi jaati
      const parsed = indianPhoneSchema.safeParse(phone);
      if (!parsed.success) throw new ApiError(400, { message: parsed.error.issues[0]?.message });
      await api.requestOtp(parsed.data);
      setStep('otp');
    });

  const verifyOtp = () =>
    run(async () => {
      const res = await api.verifyOtp(phone, otp);
      if (res.user.name) return signIn(res.accessToken, res.user);
      setSession(res);
      setStep('name');
    });

  const saveName = () =>
    run(async () => {
      if (!session) return;
      await signIn(session.accessToken, session.user);
      updateUser(await api.updateMe({ name }));
    });

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <View style={styles.header}>
          <Text style={styles.brand}>Yes Broker</Text>
          <Text style={styles.subtitle}>
            {step === 'phone' && 'Enter your mobile number'}
            {step === 'otp' && `OTP sent to +91 ${phone.replace(/\D/g, '').slice(-10)}`}
            {step === 'name' && "What's your name?"}
          </Text>
        </View>

        <View style={styles.form}>
          {step === 'phone' && (
            <TextField
              label="Mobile number"
              prefix="+91"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              maxLength={14}
              placeholder="98765 43210"
              autoFocus
              error={error}
              onSubmitEditing={requestOtp}
            />
          )}
          {step === 'otp' && (
            <>
              <TextField
                label="OTP"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="______"
                autoFocus
                error={error}
                onSubmitEditing={verifyOtp}
              />
              {DEV_OTP_HINT && (
                <Text style={styles.hint}>
                  Local testing: the OTP is {DEV_OTP_HINT} (no SMS is sent)
                </Text>
              )}
            </>
          )}
          {step === 'name' && (
            <TextField
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder="Ramesh Kumar"
              autoFocus
              autoCapitalize="words"
              error={error}
              onSubmitEditing={saveName}
            />
          )}
        </View>

        {step === 'phone' && (
          <>
            <PrimaryButton title="Send OTP" onPress={requestOtp} loading={loading} />
            <LegalConsentNote />
          </>
        )}
        {step === 'otp' && (
          <PrimaryButton
            title="Verify"
            onPress={verifyOtp}
            loading={loading}
            disabled={otp.length !== 6}
          />
        )}
        {step === 'name' && (
          <PrimaryButton
            title="Get started"
            onPress={saveName}
            loading={loading}
            disabled={name.trim().length < 2}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  container: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.xl,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  header: { marginTop: spacing.xl * 2, gap: spacing.sm },
  brand: { fontSize: 32, fontWeight: '700', color: colors.primary },
  subtitle: { fontSize: 16, color: colors.textMuted },
  form: { flex: 1, gap: spacing.md },
  hint: { fontSize: 13, color: colors.textMuted },
});
