// Ek hi map har jagah: Leaflet + OpenStreetMap tiles. Koi API key / account nahi.
// OSM ke free tiles sirf halke use ke liye — production / zyada traffic pe TILE_URL paid provider (MapTiler, Stadia) ka.
// Phone pe WebView mein, web pe iframe mein — dono ko yahi HTML milta hai, map se events JSON message se aate hain.

export interface LatLng {
  lat: number;
  lng: number;
}

/** Home map pe listing ka pin — upar price ka label */
export interface MapPin extends LatLng {
  id: string;
  label: string;
  /** Screen reader / hover pe poora naam */
  title: string;
}

export interface MapConfig {
  center: LatLng;
  zoom?: number;
  /** Price wale pins; tap → { type: 'pin', id } */
  pins?: MapPin[];
  /** Ek pin jo khiska sakte ho (post wizard); chhodne pe → { type: 'move', lat, lng } */
  draggable?: boolean;
  /** false = sirf dikhane ke liye (detail page), zoom / drag band */
  interactive?: boolean;
}

export type MapEvent =
  { type: 'ready' } | { type: 'pin'; id: string } | { type: 'move'; lat: number; lng: number };

/** Tiles yahin se badlenge (paid provider / apna server) — baaki code ko farak nahi. CARTO ab key maangta hai. */
export const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4';

/** Map se aaya message — kuch aur (ya galat) ho to null */
export function parseMapEvent(data: unknown): MapEvent | null {
  let e: unknown = data;
  if (typeof data === 'string') {
    try {
      e = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!e || typeof e !== 'object') return null;
  const m = e as Record<string, unknown>;
  if (m.source !== 'yb-map') return null;
  if (m.type === 'ready') return { type: 'ready' };
  if (m.type === 'pin' && typeof m.id === 'string') return { type: 'pin', id: m.id };
  if (m.type === 'move' && typeof m.lat === 'number' && typeof m.lng === 'number')
    return { type: 'move', lat: m.lat, lng: m.lng };
  return null;
}

/** <script> ke andar JSON — "</script>" se HTML na toote */
const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c');

export function buildMapHtml(config: MapConfig, primaryColor = '#0B6E5F'): string {
  return `<!doctype html>
<html><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="${LEAFLET}/leaflet.min.css">
<script src="${LEAFLET}/leaflet.min.js"></script>
<style>
  html, body, #map { margin: 0; height: 100%; background: #e8eef0; }
  .yb-price { background: #fff; color: #111; border: 1.5px solid ${primaryColor}; border-radius: 14px;
    padding: 3px 8px; font: 600 12px system-ui, sans-serif; white-space: nowrap;
    box-shadow: 0 1px 3px rgba(0,0,0,.25); transform: translate(-50%, -100%); display: inline-block; }
  .yb-price.active { background: ${primaryColor}; color: #fff; }
  .yb-pin svg { display: block; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
</style>
</head><body>
<div id="map"></div>
<script>
(function () {
  var cfg = ${safeJson(config)};
  function send(m) {
    m.source = 'yb-map';
    var s = JSON.stringify(m);
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(s);
    else if (window.parent !== window) window.parent.postMessage(s, '*');
  }
  var still = cfg.interactive === false;
  var map = L.map('map', {
    zoomControl: !still, dragging: !still, scrollWheelZoom: !still, doubleClickZoom: !still,
    touchZoom: !still, boxZoom: !still, keyboard: !still, attributionControl: true
  }).setView([cfg.center.lat, cfg.center.lng], cfg.zoom || 14);
  L.tileLayer(${safeJson(TILE_URL)}, { maxZoom: 19, attribution: ${safeJson(ATTRIBUTION)} }).addTo(map);

  var pinSvg = '<svg width="32" height="42" viewBox="0 0 32 42"><path d="M16 0C7.2 0 0 7 0 15.7 0 27.5 16 42 16 42s16-14.5 16-26.3C32 7 24.8 0 16 0z" fill="${primaryColor}"/><circle cx="16" cy="15.5" r="6" fill="#fff"/></svg>';
  var pinIcon = L.divIcon({ className: 'yb-pin', html: pinSvg, iconSize: [32, 42], iconAnchor: [16, 42] });

  if (!cfg.pins || !cfg.pins.length) {
    var m = L.marker([cfg.center.lat, cfg.center.lng], {
      icon: pinIcon, draggable: !!cfg.draggable, keyboard: !!cfg.draggable,
      title: cfg.draggable ? 'Property pin — drag to the exact spot' : 'Property location'
    }).addTo(map);
    if (cfg.draggable) {
      m.on('dragend', function () { var p = m.getLatLng(); send({ type: 'move', lat: p.lat, lng: p.lng }); });
      // Map pe kahin bhi tap = pin wahan
      map.on('click', function (e) { m.setLatLng(e.latlng); send({ type: 'move', lat: e.latlng.lat, lng: e.latlng.lng }); });
    }
  } else {
    var active = null;
    var bounds = [];
    cfg.pins.forEach(function (p) {
      var el = document.createElement('span');
      el.className = 'yb-price';
      el.textContent = p.label;
      var marker = L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: '', html: el, iconSize: null }),
        title: p.title, alt: p.title, riseOnHover: true
      }).addTo(map);
      marker.on('click', function () {
        if (active) active.classList.remove('active');
        el.classList.add('active'); active = el;
        send({ type: 'pin', id: p.id });
      });
      bounds.push([p.lat, p.lng]);
    });
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
    else map.setView(bounds[0], 15);
  }
  send({ type: 'ready' });
})();
</script>
</body></html>`;
}
