import { createElement, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '@/theme';
import { buildMapHtml, parseMapEvent } from './map-html';
import type { MapViewProps } from './map-view';

/** Web: wahi Leaflet map ek sandboxed iframe mein (WebView web pe nahi chalta) */
export function MapView({ config, onEvent, style, accessibilityLabel }: MapViewProps) {
  const [html] = useState(() => buildMapHtml(config, colors.primary));
  const frame = useRef<HTMLIFrameElement | null>(null);
  const handler = useRef(onEvent);
  handler.current = onEvent;

  useEffect(() => {
    const listen = (e: MessageEvent) => {
      // Sirf apne iframe ka message (page pe aur iframes ho sakte hain)
      if (e.source !== frame.current?.contentWindow) return;
      const event = parseMapEvent(e.data);
      if (event) handler.current?.(event);
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, []);

  return (
    <View style={[styles.box, style]}>
      {createElement('iframe', {
        ref: frame,
        srcDoc: html,
        title: accessibilityLabel,
        sandbox: 'allow-scripts',
        style: { border: 0, width: '100%', height: '100%', display: 'block' },
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: 'hidden', backgroundColor: colors.inputBackground },
});
