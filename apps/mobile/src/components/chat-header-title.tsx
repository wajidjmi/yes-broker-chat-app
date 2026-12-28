import type { ConversationMemberState, PresenceUpdate } from '@yes-broker/schemas';
import { StyleSheet, Text, View } from 'react-native';
import { displayName, lastSeenLabel } from '@/lib/format';
import { colors } from '@/theme';
import { Avatar } from './avatar';

interface Props {
  peer: ConversationMemberState;
  presence: PresenceUpdate | undefined;
  isTyping: boolean;
}

/** Header: avatar + naam + "online" / "typing…" / "last seen today at 14:05" */
export function ChatHeaderTitle({ peer, presence, isTyping }: Props) {
  const status = isTyping
    ? 'typing…'
    : presence?.online
      ? 'online'
      : lastSeenLabel(presence?.lastSeenAt ?? null);

  return (
    <View style={styles.row}>
      <Avatar user={peer} size={36} />
      <View>
        <Text style={styles.name} numberOfLines={1}>
          {displayName(peer)}
        </Text>
        {status ? <Text style={styles.status}>{status}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { color: colors.headerText, fontSize: 17, fontWeight: '600' },
  status: { color: colors.headerText, fontSize: 12.5, opacity: 0.85 },
});
