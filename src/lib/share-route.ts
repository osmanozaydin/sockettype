export function googleMapsDestinationUrl(lat: number, lng: number) {
  const params = new URLSearchParams({
    api: "1",
    destination: `${lat},${lng}`,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

export function appleMapsDestinationUrl(lat: number, lng: number, label?: string) {
  const daddr = label?.trim()
    ? `${label.trim()}@${lat},${lng}`
    : `${lat},${lng}`;
  return `https://maps.apple.com/?daddr=${encodeURIComponent(daddr)}&dirflg=d`;
}

/** Tesla uygulamasının paylaşım listesinde kabul ettiği Google navigasyon URI’si. */
export function googleNavigationUri(lat: number, lng: number) {
  return `google.navigation:q=${lat},${lng}`;
}

export type ShareRouteResult =
  | { ok: true; method: "share" | "open" }
  | { ok: false; method: "cancelled" | "unsupported" };

/**
 * Rotayı / istasyonu Tesla uygulamasına göndermek için:
 * 1) Web Share API (mobilde listeden Tesla seçilir)
 * 2) Aksi halde Google Maps yol tarifi sekmesi
 */
export async function shareRouteToTesla(opts: {
  lat: number;
  lng: number;
  label: string;
  originLabel?: string;
}): Promise<ShareRouteResult> {
  const mapsUrl = googleMapsDestinationUrl(opts.lat, opts.lng);
  const title = opts.label;
  const text = opts.originLabel
    ? `${opts.originLabel} → ${opts.label}\nTesla uygulamasında açmak için paylaşım listesinden Tesla’yı seçin.`
    : `${opts.label}\nTesla uygulamasında açmak için paylaşım listesinden Tesla’yı seçin.`;

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title,
        text,
        url: mapsUrl,
      });
      return { ok: true, method: "share" };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return { ok: false, method: "cancelled" };
      }
    }
  }

  if (typeof window === "undefined") {
    return { ok: false, method: "unsupported" };
  }

  window.open(mapsUrl, "_blank", "noopener,noreferrer");
  return { ok: true, method: "open" };
}
