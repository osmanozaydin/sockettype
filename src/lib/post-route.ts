import type { RoutePlan } from "@/lib/types";

/** Gönderi kartında çizilen hafif rota önizlemesi. */
export type RoutePreview = {
  /** [lat, lng] — en fazla PREVIEW_POINTS nokta */
  line: [number, number][];
  stops: { lat: number; lng: number; title: string; brand: string }[];
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
};

export type SharedRoute = {
  title: string;
  originLabel: string;
  destinationLabel: string;
  distanceKm: number;
  durationSec: number;
  stopCount: number;
  saveCount: number;
  brands: string[];
  preview: RoutePreview;
};

const PREVIEW_POINTS = 90;

function downsample(coords: [number, number][], max: number): [number, number][] {
  if (coords.length <= max) return coords;
  const step = (coords.length - 1) / (max - 1);
  const out: [number, number][] = [];
  for (let i = 0; i < max; i++) out.push(coords[Math.round(i * step)]);
  return out;
}

const round = (n: number) => Math.round(n * 1e5) / 1e5;

/** Kayıtlı rota planından gönderiye eklenecek anlık görüntüyü üretir. */
export function buildPostRoute(input: { title: string; originLabel: string; destinationLabel: string; plan: RoutePlan }) {
  const { plan } = input;
  const preview: RoutePreview = {
    // plan.coords [lng, lat] biçimindedir; önizleme [lat, lng] saklar
    line: downsample(plan.coords ?? [], PREVIEW_POINTS).map(([lng, lat]) => [round(lat), round(lng)]),
    stops: (plan.stops ?? []).map((s) => ({ lat: round(s.lat), lng: round(s.lng), title: s.title, brand: s.brand })),
    origin: { lat: plan.origin.lat, lng: plan.origin.lng },
    destination: { lat: plan.destination.lat, lng: plan.destination.lng },
  };
  return {
    title: input.title.slice(0, 120),
    originLabel: input.originLabel,
    destinationLabel: input.destinationLabel,
    distanceKm: Math.round((plan.totalDistanceKm ?? 0) * 10) / 10,
    durationSec: Math.round(plan.durationSec ?? 0),
    stopCount: plan.stops?.length ?? 0,
    previewJson: JSON.stringify(preview),
    planJson: JSON.stringify(plan),
  };
}

/** Gönderi listelerinde planJson'ı çekmeden önizlemeyi seçer. */
export const postRouteSelect = {
  title: true,
  originLabel: true,
  destinationLabel: true,
  distanceKm: true,
  durationSec: true,
  stopCount: true,
  saveCount: true,
  previewJson: true,
} as const;

export function serializePostRoute(
  r: {
    title: string;
    originLabel: string;
    destinationLabel: string;
    distanceKm: number;
    durationSec: number;
    stopCount: number;
    saveCount: number;
    previewJson: string;
  } | null | undefined,
): SharedRoute | null {
  if (!r) return null;
  let preview: RoutePreview;
  try {
    preview = JSON.parse(r.previewJson) as RoutePreview;
  } catch {
    return null;
  }
  return {
    title: r.title,
    originLabel: r.originLabel,
    destinationLabel: r.destinationLabel,
    distanceKm: r.distanceKm,
    durationSec: r.durationSec,
    stopCount: r.stopCount,
    saveCount: r.saveCount,
    brands: [...new Set(preview.stops.map((s) => s.brand).filter(Boolean))],
    preview,
  };
}

export function formatRouteDuration(sec: number) {
  const m = Math.round(sec / 60);
  const h = Math.floor(m / 60);
  return h ? `${h} sa ${m % 60 ? `${m % 60} dk` : ""}`.trim() : `${m} dk`;
}

/**
 * Önizleme noktalarını w×h kutusuna sığdırır (enlem düzeltmeli eşit ölçek).
 * SVG çizimi için [x, y] döner.
 */
export function projectPreview(p: RoutePreview, w: number, h: number, pad = 12) {
  const pts = [...p.line, [p.origin.lat, p.origin.lng] as [number, number], [p.destination.lat, p.destination.lng] as [number, number]];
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
  const xy = (lat: number, lng: number): [number, number] => [
    Math.round((offX + (lng - minLng) * k * scale) * 10) / 10,
    Math.round((offY + (maxLat - lat) * scale) * 10) / 10,
  ];
  return {
    path: p.line.map(([a, b], i) => `${i ? "L" : "M"}${xy(a, b).join(" ")}`).join(" "),
    origin: xy(p.origin.lat, p.origin.lng),
    destination: xy(p.destination.lat, p.destination.lng),
    stops: p.stops.map((s) => xy(s.lat, s.lng)),
  };
}
