import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';
import { API_URL } from '@/config';
import { colors } from '@/theme';
import { buildMapHtml, parseMapEvent, type MapConfig, type MapEvent } from './map-html';

export interface MapViewProps {
  /** Sirf pehli baar padha jaata hai — bahar se center / pins badlne ho to `key` badlo (map dobara banega) */
  config: MapConfig;
  onEvent?: (event: MapEvent) => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel: string;
}

/** Phone: Leaflet map WebView mein (Expo Go mein bhi chalta hai, koi API key nahi) */
export function MapView({ config, onEvent, style, accessibilityLabel }: MapViewProps) {
  const [html] = useState(() => buildMapHtml(config, colors.primary));
  return (
    <View style={[styles.box, style]} accessibilityLabel={accessibilityLabel}>
      <WebView
        originWhitelist={['*']}
        // baseUrl = apna server — tiles ki request ke saath Referer jaata hai (OSM ki policy)
        source={{ html, baseUrl: `${API_URL}/` }}
        onMessage={(e) => {
          const event = parseMapEvent(e.nativeEvent.data);
          if (event) onEvent?.(event);
        }}
        // Map ke andar ka drag map ka — bahar ki ScrollView ka nahi
        nestedScrollEnabled
        scrollEnabled={false}
        setSupportMultipleWindows={false}
        style={styles.web}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: colors.inputBackground },
  web: { flex: 1, backgroundColor: 'transparent' },
});
