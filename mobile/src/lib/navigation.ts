import {
  cumulativeDistancesKm,
  distanceToPolylineMeters,
  haversineMeters,
  pointAtDistanceKm,
  toRad,
  type LatLng,
} from "@/src/lib/geo";
import type { RoutePlanStop } from "@/src/api/types";

export type NavFrame = {
  position: LatLng;
  rawPosition: LatLng;
  bearing: number;
  routeBearing: number;
  progressKm: number;
  remainingKm: number;
  totalKm: number;
  progressRatio: number;
  nextStop: RoutePlanStop | null;
  distanceToNextStopKm: number | null;
  arrived: boolean;
  speedKmh: number | null;
  accuracyM: number | null;
  offRouteMeters: number;
  offRoute: boolean;
};

export function bearingDegrees(from: LatLng, to: LatLng) {
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function normalizeBearing(deg: number) {
  return ((deg % 360) + 360) % 360;
}

export function lerpBearing(from: number, to: number, t: number) {
  const diff = ((to - from + 540) % 360) - 180;
  return normalizeBearing(from + diff * Math.min(1, Math.max(0, t)));
}

export function shortestBearingDelta(from: number, to: number) {
  return Math.abs(((to - from + 540) % 360) - 180);
}

export function buildRouteMetrics(coords: [number, number][]) {
  const cumKm = cumulativeDistancesKm(coords);
  return {
    coords,
    cumKm,
    totalKm: cumKm[cumKm.length - 1] || 0,
  };
}

export function frameFromGps(params: {
  coords: [number, number][];
  cumKm: number[];
  stops: RoutePlanStop[];
  gps: LatLng;
  headingDeg?: number | null;
  speedMps?: number | null;
  accuracyM?: number | null;
  previousProgressKm?: number;
  offRouteThresholdM?: number;
}): NavFrame {
  const {
    coords,
    cumKm,
    stops,
    gps,
    headingDeg = null,
    speedMps = null,
    accuracyM = null,
    previousProgressKm = 0,
    offRouteThresholdM = 80,
  } = params;

  const totalKm = cumKm[cumKm.length - 1] || 0;
  const snap = distanceToPolylineMeters(gps, coords);

  let progressKm = snap.alongKmApprox;
  if (progressKm + 0.15 < previousProgressKm && snap.distance < offRouteThresholdM) {
    progressKm = previousProgressKm;
  }
  progressKm = Math.max(0, Math.min(totalKm, progressKm));

  const snapped = pointAtDistanceKm(coords, cumKm, progressKm);
  const ahead = pointAtDistanceKm(
    coords,
    cumKm,
    Math.min(totalKm, progressKm + 0.12),
  );

  const routeBearing =
    haversineMeters(snapped, ahead) < 2
      ? 0
      : bearingDegrees(snapped, ahead);

  const speedKmh =
    speedMps != null && Number.isFinite(speedMps) && speedMps >= 0
      ? speedMps * 3.6
      : null;

  const hasGpsHeading =
    headingDeg != null && Number.isFinite(headingDeg) && headingDeg >= 0;
  const bearing =
    hasGpsHeading && (speedKmh == null || speedKmh >= 5)
      ? normalizeBearing(headingDeg as number)
      : routeBearing;

  const nextStop =
    stops.find((s) => s.alongRouteKm > progressKm + 0.05) ?? null;

  return {
    position: snapped,
    rawPosition: gps,
    bearing,
    routeBearing,
    progressKm,
    remainingKm: Math.max(0, totalKm - progressKm),
    totalKm,
    progressRatio: totalKm > 0 ? progressKm / totalKm : 1,
    nextStop,
    distanceToNextStopKm: nextStop
      ? Math.max(0, nextStop.alongRouteKm - progressKm)
      : null,
    arrived: progressKm >= totalKm - 0.05 && snap.distance < offRouteThresholdM,
    speedKmh,
    accuracyM: accuracyM != null && Number.isFinite(accuracyM) ? accuracyM : null,
    offRouteMeters: snap.distance,
    offRoute: snap.distance > offRouteThresholdM,
  };
}

export function splitRouteCoords(
  coords: [number, number][],
  cumKm: number[],
  progressKm: number,
): { done: [number, number][]; remaining: [number, number][] } {
  if (!coords.length) return { done: [], remaining: [] };
  const total = cumKm[cumKm.length - 1] || 0;
  if (progressKm <= 0) return { done: [coords[0]], remaining: coords };
  if (progressKm >= total)
    return { done: coords, remaining: [coords[coords.length - 1]] };

  let i = 1;
  while (i < cumKm.length && cumKm[i] < progressKm) i++;
  const mid = pointAtDistanceKm(coords, cumKm, progressKm);
  const midCoord: [number, number] = [mid.lng, mid.lat];
  return {
    done: [...coords.slice(0, i), midCoord],
    remaining: [midCoord, ...coords.slice(i)],
  };
}

export function estimateEtaSeconds(
  remainingKm: number,
  speedKmh: number | null | undefined,
) {
  if (!speedKmh || speedKmh < 3) return null;
  return (remainingKm / speedKmh) * 3600;
}

export function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h <= 0) return `${m} dk`;
  return `${h} sa ${m} dk`;
}
