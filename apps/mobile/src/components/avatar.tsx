import type { PublicUser } from '@yes-broker/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { initials } from '@/lib/format';
import { colors, radius } from '@/theme';

// Naam se hamesha same rang
const PALETTE = ['#00A884', '#53BDEB', '#FF7F66', '#A78BFA', '#FFB020', '#06CF9C', '#E26AB6'];
const colorFor = (seed: string) =>
  PALETTE[[...seed].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % PALETTE.length]!;

export function Avatar({
  user,
  size = 48,
}: {
  user: Pick<PublicUser, 'id' | 'name' | 'phone'>;
  size?: number;
}) {
  return (
    <View
      style={[styles.circle, { width: size, height: size, backgroundColor: colorFor(user.id) }]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text style={[styles.text, { fontSize: size * 0.38 }]}>{initials(user)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: radius.avatar, alignItems: 'center', justifyContent: 'center' },
  text: { color: colors.headerText, fontWeight: '600' },
});
