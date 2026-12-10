import Ionicons from '@expo/vector-icons/Ionicons';
import type { ListingPhoto } from '@yes-broker/schemas';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { resolveMediaUrl } from '@/lib/media';
import { colors } from '@/theme';

/** Listing ki saari photos poori screen pe — swipe karke dekho */
export function PhotoGallery({
  photos,
  startIndex,
  onClose,
}: {
  photos: ListingPhoto[];
  startIndex: number | null;
  onClose: () => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex ?? 0);

  return (
    <Modal
      visible={startIndex !== null}
      animationType="fade"
      onRequestClose={onClose}
      onShow={() => setIndex(startIndex ?? 0)}
    >
      <View style={styles.screen}>
        <FlatList
          data={photos}
          horizontal
          pagingEnabled
          initialScrollIndex={startIndex ?? 0}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(p, i) => `${p.url}-${i}`}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <Image
              source={{ uri: resolveMediaUrl(item.url) }}
              style={{ width, height: '100%' }}
              contentFit="contain"
            />
          )}
        />
        <View style={[styles.top, { top: insets.top + 8 }]}>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close photos"
            hitSlop={10}
          >
            <Ionicons name="close" size={28} color={colors.headerText} />
          </Pressable>
          <Text style={styles.counter}>{`${index + 1} / ${photos.length}`}</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  top: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  counter: { color: colors.headerText, fontSize: 15, fontWeight: '600' },
});
