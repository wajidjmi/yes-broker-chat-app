import { formatPrice, type ListingCard } from '@yes-broker/schemas';
import { Platform, Share } from 'react-native';

/** Web pe sirf jab browser share support kare (warna button hi mat dikhao) */
export const canShare = (): boolean =>
  Platform.OS !== 'web' ||
  (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

export async function shareListing(
  l: Pick<ListingCard, 'title' | 'price' | 'listingType' | 'locality' | 'city'>,
) {
  try {
    await Share.share({
      message: `${l.title} — ${formatPrice(l.price, l.listingType)}\n${l.locality}, ${l.city}\nShared from Yes Broker`,
    });
  } catch {
    // User ne cancel kiya ya share available nahi — kuch nahi karna
  }
}
