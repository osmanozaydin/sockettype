import type { SocketAvailability, StationDetail, StationSocket } from "./types";

/** Soketin şu anki durumu (EPDK günlük zaman çizelgesinden hesaplanır). */
export type SocketNow = {
  /** FREE | IN_USE | FAULT | RESERVED | UNKNOWN */
  status: string;
  /** Bu durum ne zamandan beri sürüyor ("HH:mm", Türkiye saati). Gün başıysa null. */
  since: string | null;
};

/** EPDK saatleri Türkiye yerel saatidir (ofsetsiz); sunucu UTC'de çalışsa da doğru karşılaştırma için. */
function istanbulNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
  // "2026-12-06 14:15:48" → "2026-12-06T14:15:48"
  return parts.replace(" ", "T");
}

const key = (s: string) => s.slice(0, 19);

function normalize(a: SocketAvailability) {
  if (a.reservationid && a.status === "FREE") return "RESERVED";
  return a.status || "UNKNOWN";
}

export function socketNow(socket: StationSocket, now = istanbulNow()): SocketNow {
  const slots = socket.availability ?? [];
  const idx = slots.findIndex((a) => key(a.startTime) <= now && now < key(a.endTime));
  if (idx < 0) {
    // Çizelge bugünü kapsamıyorsa: hiç kayıt yoksa bilinmiyor, yalnız FREE ise müsait say
    if (slots.length && slots.every((a) => a.status === "FREE")) return { status: "FREE", since: null };
    return { status: "UNKNOWN", since: null };
  }
  const cur = slots[idx];
  const status = cur.active === 0 ? "UNKNOWN" : normalize(cur);
  const midnight = cur.startTime.slice(11, 16) === "00:00";
  return { status, since: midnight ? null : cur.startTime.slice(11, 16) };
}

/** Detay yanıtındaki her sokete `now` alanı ekler. */
export function withSocketNow(detail: StationDetail): StationDetail {
  const now = istanbulNow();
  return { ...detail, sockets: detail.sockets.map((s) => ({ ...s, now: socketNow(s, now) })) };
}
