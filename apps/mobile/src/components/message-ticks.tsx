import Ionicons from '@expo/vector-icons/Ionicons';
import type { TickStatus } from '@yes-broker/chat-core';
import { colors } from '@/theme';

const ICONS: Record<
  TickStatus,
  { name: keyof typeof Ionicons.glyphMap; color: string; label: string }
> = {
  pending: { name: 'time-outline', color: colors.textMuted, label: 'Bhej rahe hain' },
  sent: { name: 'checkmark', color: colors.textMuted, label: 'Sent' },
  delivered: { name: 'checkmark-done', color: colors.textMuted, label: 'Delivered' },
  read: { name: 'checkmark-done', color: colors.tickRead, label: 'Read' },
  failed: { name: 'alert-circle', color: colors.danger, label: 'Nahi gaya' },
};

/** 🕓 → ✓ → ✓✓ → ✓✓ (blue) */
export function MessageTicks({ status, size = 16 }: { status: TickStatus; size?: number }) {
  const icon = ICONS[status];
  return (
    <Ionicons
      name={icon.name}
      size={size}
      color={icon.color}
      accessibilityLabel={icon.label}
      testID={`tick-${status}`}
    />
  );
}
