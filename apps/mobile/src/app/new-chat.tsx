import { ApiError } from '@yes-broker/api-client';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/auth-context';
import { useChatClient } from '@/chat/chat-context';
import { PrimaryButton, TextField } from '@/components/form';
import { colors, spacing } from '@/theme';

export default function NewChatScreen() {
  const router = useRouter();
  const { api } = useAuth();
  const chat = useChatClient();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const start = async () => {
    setError(null);
    setLoading(true);
    try {
      const conversation = await api.startConversation({ phone });
      chat.addConversation(conversation);
      router.replace(`/chat/${conversation.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Server se connect nahi ho paaya');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <TextField
        label="Kis number se chat karni hai?"
        prefix="+91"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        maxLength={14}
        placeholder="98765 43210"
        autoFocus
        error={error}
        onSubmitEditing={start}
      />
      <Text style={styles.hint}>
        Woh abhi app pe nahi hai to bhi chalega — login karte hi unhe aapki chat dikhegi.
      </Text>
      <PrimaryButton title="Chat shuru karo" onPress={start} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: spacing.xl,
    gap: spacing.lg,
    backgroundColor: colors.surface,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  hint: { fontSize: 13, color: colors.textMuted },
});
