import type { RoutePlan, RouteStrategy, RouteViaItem, SocketFilter } from "@/src/api/types";

/** Rota tercihleri: planlayıcı ve ayarlar ekranı aynı etiketleri kullanır. */
export const STRATEGY_OPTIONS: { id: RouteStrategy; label: string; hint: string }[] = [
  { id: "auto", label: "Otomatik", hint: "Sistem dengeli bir rota seçer" },
  { id: "fastest", label: "En hızlı", hint: "Yüksek güçlü DC, kısa molalar" },
  { id: "cheapest", label: "En ucuz", hint: "kWh fiyatı düşük istasyonlar" },
  { id: "comfort", label: "En konforlu", hint: "Daha sık mola, geniş batarya payı" },
];

export const SOCKET_OPTIONS: { id: SocketFilter; label: string }[] = [
  { id: "any", label: "Hepsi" },
  { id: "dc", label: "Sadece DC" },
  { id: "ac", label: "Sadece AC" },
];

export function strategyLabel(s?: RouteStrategy | null) {
  return STRATEGY_OPTIONS.find((o) => o.id === s)?.label ?? "Otomatik";
}

export function socketLabel(s?: SocketFilter | null) {
  return SOCKET_OPTIONS.find((o) => o.id === s)?.label ?? "Hepsi";
}

/** Planın durak ve ara noktalarını rota sırasıyla tek listede verir. */
export type TimelineItem =
  | { kind: "charge"; along: number; stop: RoutePlan["stops"][number] }
  | { kind: "waypoint"; along: number; wp: NonNullable<RoutePlan["waypoints"]>[number] };

export function timelineOf(plan: RoutePlan): TimelineItem[] {
  const items: TimelineItem[] = [
    ...plan.stops.map((stop) => ({ kind: "charge" as const, along: stop.alongRouteKm, stop })),
    ...(plan.waypoints ?? []).map((wp) => ({ kind: "waypoint" as const, along: wp.alongRouteKm, wp })),
  ];
  return items.sort((a, b) => a.along - b.along);
}

export function toVia(items: TimelineItem[]): RouteViaItem[] {
  return items.map((it) =>
    it.kind === "charge"
      ? { kind: "charge", stationId: it.stop.stationId }
      : { kind: "waypoint", lat: it.wp.lat, lng: it.wp.lng, label: it.wp.label },
  );
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLng - aLng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** Noktanın rota çizgisi (coords [lng, lat]) boyunca yaklaşık km konumu. */
export function alongKmOf(coords: [number, number][], lat: number, lng: number) {
  let best = 0;
  let bestD = Infinity;
  let cum = 0;
  for (let i = 0; i < coords.length; i++) {
    if (i > 0) cum += haversineKm(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]);
    const d = haversineKm(lat, lng, coords[i][1], coords[i][0]);
    if (d < bestD) {
      bestD = d;
      best = cum;
    }
  }
  return best;
}

/** Sunucuya gönderilecek kadar seyreltilmiş rota çizgisi. */
export function thinCoords(coords: [number, number][], max = 1500) {
  if (coords.length <= max) return coords;
  const step = Math.ceil(coords.length / max);
  const out = coords.filter((_, i) => i % step === 0);
  const last = coords[coords.length - 1];
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

export function formatTl(v: number) {
  return `${Math.round(v).toLocaleString("tr-TR")} TL`;
}

export function formatKwh(v: number) {
  return `${v.toLocaleString("tr-TR", { maximumFractionDigits: 2 })} TL/kWh`;
}
