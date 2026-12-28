import { Link } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { colors } from '@/theme';

/** Login ke neeche: "By continuing, you agree to our Terms of Service and Privacy Policy." */
export function LegalConsentNote() {
  return (
    <Text style={styles.note}>
      By continuing, you agree to our{' '}
      <Link href="/legal/terms" style={styles.link} accessibilityRole="link">
        Terms of Service
      </Link>{' '}
      and{' '}
      <Link href="/legal/privacy" style={styles.link} accessibilityRole="link">
        Privacy Policy
      </Link>
      .
    </Text>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, lineHeight: 19, color: colors.textMuted, textAlign: 'center' },
  link: { color: colors.primary, fontWeight: '600' },
});
