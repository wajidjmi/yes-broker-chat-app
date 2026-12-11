import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { DRAFT_NOTICE, isLegalDoc, LEGAL_DOCUMENTS } from '@/legal/documents';
import { colors, spacing } from '@/theme';

/** Privacy Policy / Terms — login se pehle bhi khulti hai (login screen ke link se) */
export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  if (!isLegalDoc(doc)) return <Redirect href="/" />;
  const d = LEGAL_DOCUMENTS[doc];

  return (
    <>
      <Stack.Screen options={{ title: d.title }} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {d.title}
        </Text>
        <Text style={styles.muted}>Last updated: {d.lastUpdated}</Text>
        <View style={styles.draft}>
          <Text style={styles.draftText}>{DRAFT_NOTICE}</Text>
        </View>
        <Text style={styles.paragraph}>{d.intro}</Text>
        {d.sections.map((s) => (
          <View key={s.heading} style={styles.section}>
            <Text style={styles.heading} accessibilityRole="header">
              {s.heading}
            </Text>
            {s.paragraphs?.map((p) => (
              <Text key={p} style={styles.paragraph}>
                {p}
              </Text>
            ))}
            {s.bullets?.map((b) => (
              <View key={b} style={styles.bullet}>
                <Text style={styles.paragraph}>•</Text>
                <Text style={[styles.paragraph, styles.bulletText]}>{b}</Text>
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xl * 2,
    gap: spacing.md,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
  draft: { backgroundColor: colors.banner, borderRadius: 8, padding: spacing.md },
  draftText: { fontSize: 13, color: colors.tagWarnText },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  paragraph: { fontSize: 15, lineHeight: 22, color: colors.text },
  bullet: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
  bulletText: { flex: 1 },
});
