import * as Location from 'expo-location';
import { Platform } from 'react-native';

export interface CityPreset {
  name: string;
  lat: number;
  lng: number;
}

/** GPS na mile to city chuno — location us city ke center pe (map pin baad mein) */
export const CITY_PRESETS: CityPreset[] = [
  { name: 'Gurugram', lat: 28.4595, lng: 77.0266 },
  { name: 'Delhi', lat: 28.6139, lng: 77.209 },
  { name: 'Noida', lat: 28.5355, lng: 77.391 },
  { name: 'Ghaziabad', lat: 28.6692, lng: 77.4538 },
  { name: 'Faridabad', lat: 28.4089, lng: 77.3178 },
  { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Kolkata', lat: 22.5726, lng: 88.3639 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462 },
];

export interface CurrentPlace {
  lat: number;
  lng: number;
  locality?: string;
  city?: string;
  pincode?: string;
}

export class LocationDeniedError extends Error {
  constructor() {
    super('Location permission denied — pick a city instead');
  }
}

/** Phone ki GPS location (+ phone pe address ka andaaza). Web pe sirf lat/lng. */
export async function getCurrentPlace(): Promise<CurrentPlace> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) throw new LocationDeniedError();
  const { coords } = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  const place: CurrentPlace = { lat: coords.latitude, lng: coords.longitude };

  // reverseGeocodeAsync web pe nahi chalta (SDK 58 docs)
  if (Platform.OS !== 'web') {
    try {
      const [address] = await Location.reverseGeocodeAsync({
        latitude: place.lat,
        longitude: place.lng,
      });
      if (address) {
        place.locality = address.district ?? address.subregion ?? address.name ?? undefined;
        place.city = address.city ?? undefined;
        place.pincode = address.postalCode ?? undefined;
      }
    } catch {
      // address nahi mila — user khud bhar dega
    }
  }
  return place;
}
