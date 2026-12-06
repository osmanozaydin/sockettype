import type { RoutePreview } from "@/src/api/types";

/** Önizleme noktalarını w×h kutusuna sığdırır (enlem düzeltmeli eşit ölçek). */
export function projectPreview(p: RoutePreview, w: number, h: number, pad = 12) {
  const pts: [number, number][] = [...p.line, [p.origin.lat, p.origin.lng], [p.destination.lat, p.destination.lng]];
  const lats = pts.map((q) => q[0]);
  const lngs = pts.map((q) => q[1]);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180) || 1;
  const spanX = Math.max((maxLng - minLng) * k, 1e-6);
  const spanY = Math.max(maxLat - minLat, 1e-6);
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanY);
  const offX = (w - spanX * scale) / 2;
  const offY = (h - spanY * scale) / 2;
  const xy = (lat: number, lng: number): [number, number] => [offX + (lng - minLng) * k * scale, offY + (maxLat - lat) * scale];
  return {
    line: p.line.map(([a, b]) => xy(a, b)),
    origin: xy(p.origin.lat, p.origin.lng),
    destination: xy(p.destination.lat, p.destination.lng),
    stops: p.stops.map((s) => xy(s.lat, s.lng)),
  };
}

/** Uzun rotayı çizmek için noktaları seyreltir. */
export function thinCoords(coords: [number, number][], max = 70): [number, number][] {
  if (coords.length <= max) return coords;
  const step = (coords.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => coords[Math.round(i * step)]);
}

export function formatRouteDuration(sec: number) {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  return h ? `${h} sa${m % 60 ? ` ${m % 60} dk` : ""}` : `${m} dk`;
}
