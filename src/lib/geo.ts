export type LatLng = { lat: number; lng: number };

const EARTH_RADIUS_M = 6371000;

export function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(a: LatLng, b: LatLng) {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** GeoJSON LineString coordinates are [lng, lat] */
export function cumulativeDistancesKm(coords: [number, number][]) {
  const out = [0];
  for (let i = 1; i < coords.length; i++) {
    const prev = { lat: coords[i - 1][1], lng: coords[i - 1][0] };
    const curr = { lat: coords[i][1], lng: coords[i][0] };
    out.push(out[i - 1] + haversineMeters(prev, curr) / 1000);
  }
  return out;
}

export function pointAtDistanceKm(
  coords: [number, number][],
  cumKm: number[],
  targetKm: number,
): LatLng {
  if (targetKm <= 0) return { lat: coords[0][1], lng: coords[0][0] };
  const total = cumKm[cumKm.length - 1];
  if (targetKm >= total) {
    const last = coords[coords.length - 1];
    return { lat: last[1], lng: last[0] };
  }
  let i = 1;
  while (i < cumKm.length && cumKm[i] < targetKm) i++;
  const a = coords[i - 1];
  const b = coords[i];
  const seg = cumKm[i] - cumKm[i - 1] || 1;
  const t = (targetKm - cumKm[i - 1]) / seg;
  return {
    lat: a[1] + (b[1] - a[1]) * t,
    lng: a[0] + (b[0] - a[0]) * t,
  };
}

export function distanceToSegmentMeters(
  p: LatLng,
  a: LatLng,
  b: LatLng,
): number {
  const ax = a.lng;
  const ay = a.lat;
  const bx = b.lng;
  const by = b.lat;
  const px = p.lng;
  const py = p.lat;
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return haversineMeters(p, a);
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)),
  );
  return haversineMeters(p, { lat: ay + t * dy, lng: ax + t * dx });
}

export function distanceToPolylineMeters(
  p: LatLng,
  coords: [number, number][],
): { distance: number; alongKmApprox: number } {
  let best = Infinity;
  let bestAlong = 0;
  let traveled = 0;
  for (let i = 1; i < coords.length; i++) {
    const a = { lat: coords[i - 1][1], lng: coords[i - 1][0] };
    const b = { lat: coords[i][1], lng: coords[i][0] };
    const segLen = haversineMeters(a, b);
    const d = distanceToSegmentMeters(p, a, b);
    if (d < best) {
      best = d;
      // rough projection along route
      const ax = a.lng;
      const ay = a.lat;
      const bx = b.lng;
      const by = b.lat;
      const dx = bx - ax;
      const dy = by - ay;
      const t =
        dx === 0 && dy === 0
          ? 0
          : Math.max(
              0,
              Math.min(
                1,
                ((p.lng - ax) * dx + (p.lat - ay) * dy) / (dx * dx + dy * dy),
              ),
            );
      bestAlong = traveled + (segLen * t) / 1000;
    }
    traveled += segLen / 1000;
  }
  return { distance: best, alongKmApprox: bestAlong };
}
