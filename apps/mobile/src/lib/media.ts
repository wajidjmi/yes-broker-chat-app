import type { ApiClient } from '@yes-broker/api-client';
import type { ListingPhotoInput } from '@yes-broker/schemas';
import { Platform } from 'react-native';
import { API_URL } from '@/config';

/** Server `/uploads/…` deta hai — app ko poora link chahiye (phone pe Mac ka IP) */
export function resolveMediaUrl(url: string): string {
  return url.startsWith('/') ? `${API_URL}${url}` : url;
}

/** Image picker ka ek asset (sirf jo humein chahiye) */
export interface PickedImage {
  uri: string;
  width: number;
  height: number;
  mimeType?: string | null;
  fileName?: string | null;
  /** Sirf web pe — browser ka File */
  file?: Blob | null;
}

/** Ek photo server pe bhejo → listing mein lagane layak `{ url, width, height }` */
export async function uploadPhoto(
  api: Pick<ApiClient, 'uploadMedia'>,
  image: PickedImage,
): Promise<ListingPhotoInput> {
  const form = new FormData();
  if (Platform.OS === 'web' && image.file) {
    form.append('file', image.file, image.fileName ?? 'photo.jpg');
  } else {
    // React Native ka FormData file ko { uri, name, type } se bhejta hai
    form.append('file', {
      uri: image.uri,
      name: image.fileName ?? 'photo.jpg',
      type: image.mimeType ?? 'image/jpeg',
    } as unknown as Blob);
  }
  const { url } = await api.uploadMedia(form);
  return {
    url,
    ...(image.width > 0 && { width: Math.round(image.width) }),
    ...(image.height > 0 && { height: Math.round(image.height) }),
  };
}
