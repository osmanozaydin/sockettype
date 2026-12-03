import {
  cumulativeDistancesKm,
  distanceToPolylineMeters,
  type LatLng,
} from "@/lib/geo";
import type { StationSummary } from "@/lib/types";

export type RoutePlanStop = {
  order: number;
  stationId: number;
  title: string;
  brand: string;
  lat: number;
  lng: number;
  alongRouteKm: number;
  arriveSoc: number;
  departSoc: number;
  available: boolean;
};

export type RoutePlanInput = {
  coords: [number, number][]; // [lng, lat]
  distanceKm: number;
  durationSec: number;
  wltpKm: number;
  startSoc: number;
  endSoc: number;
  stations: StationSummary[];
  corridorMeters?: number;
  chargeTargetSoc?: number;
  minSoc?: number;
  wltpFactor?: number;
};

export type RoutePlanResult = {
  ok: boolean;
  error?: string;
  effectiveWltpKm: number;
  totalDistanceKm: number;
  durationSec: number;
  stops: RoutePlanStop[];
  estimatedArrivalSoc: number;
  coords: [number, number][];
};

type StationAlong = StationSummary & {
  alongKm: number;
  offsetM: number;
};

function socAfterDrive(soc: number, distanceKm: number, kmPerPercent: number) {
  return soc - distanceKm / kmPerPercent;
}

export function planChargingRoute(input: RoutePlanInput): RoutePlanResult {
  const corridorMeters = input.corridorMeters ?? 8000;
  const chargeTargetSoc = input.chargeTargetSoc ?? 80;
  const minSoc = input.minSoc ?? 12;
  const wltpFactor = input.wltpFactor ?? 0.85;
  const effectiveWltpKm = Math.max(1, input.wltpKm * wltpFactor);
  const kmPerPercent = effectiveWltpKm / 100;

  const coords = input.coords;
  if (coords.length < 2) {
    return {
      ok: false,
      error: "Rota geometrisi geçersiz",
      effectiveWltpKm,
      totalDistanceKm: 0,
      durationSec: 0,
      stops: [],
      estimatedArrivalSoc: input.startSoc,
      coords,
    };
  }

  const cum = cumulativeDistancesKm(coords);
  const totalDistanceKm = input.distanceKm || cum[cum.length - 1];

  const alongStations: StationAlong[] = [];
  for (const station of input.stations) {
    const { distance, alongKmApprox } = distanceToPolylineMeters(
      { lat: station.lat, lng: station.lng },
      coords,
    );
    if (distance <= corridorMeters) {
      alongStations.push({
        ...station,
        alongKm: alongKmApprox,
        offsetM: distance,
      });
    }
  }
  alongStations.sort((a, b) => a.alongKm - b.alongKm);

  const stops: RoutePlanStop[] = [];
  let cursorKm = 0;
  let soc = input.startSoc;
  let guard = 0;

  while (guard++ < 20) {
    const remaining = totalDistanceKm - cursorKm;
    const socAtDest = socAfterDrive(soc, remaining, kmPerPercent);
    if (socAtDest >= input.endSoc && socAtDest >= minSoc) {
      return {
        ok: true,
        effectiveWltpKm,
        totalDistanceKm,
        durationSec: input.durationSec,
        stops,
        estimatedArrivalSoc: Math.round(socAtDest),
        coords,
      };
    }

    // Ne kadar ileri gidebiliriz (minSoc altına düşmeden)
    const maxDriveKm = Math.max(0, (soc - minSoc) * kmPerPercent);
    if (maxDriveKm < 5) {
      return {
        ok: false,
        error:
          "Başlangıç şarjı bu rota için yetersiz. Başlangıç yüzdesini yükseltin veya daha yakın bir hedef seçin.",
        effectiveWltpKm,
        totalDistanceKm,
        durationSec: input.durationSec,
        stops,
        estimatedArrivalSoc: Math.round(soc),
        coords,
      };
    }

    // Mümkün olduğunca uzağa git, ama varış SoC'sini de hesaba kat
    // Şarj noktası: reachable zone içinde en ilerideki uygun istasyon
    const searchFrom = cursorKm + 3;
    const searchTo = cursorKm + maxDriveKm * 0.92;

    const candidates = alongStations.filter(
      (s) =>
        s.alongKm >= searchFrom &&
        s.alongKm <= searchTo &&
        !stops.some((st) => st.stationId === s.id),
    );

    if (candidates.length === 0) {
      return {
        ok: false,
        error:
          "Rota üzerinde menzile uygun şarj istasyonu bulunamadı. Koridor dışında kalıyor olabilir.",
        effectiveWltpKm,
        totalDistanceKm,
        durationSec: input.durationSec,
        stops,
        estimatedArrivalSoc: Math.round(soc),
        coords,
      };
    }

    // En uzaktaki, mümkünse müsait ve rota üstüne yakın istasyon
    candidates.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (Math.abs(b.alongKm - a.alongKm) > 15) return b.alongKm - a.alongKm;
      return a.offsetM - b.offsetM;
    });

    // Prefer farthest among top available group
    const preferredPool = candidates.filter((c) => c.available === candidates[0].available);
    preferredPool.sort((a, b) => b.alongKm - a.alongKm || a.offsetM - b.offsetM);
    const pick = preferredPool[0];

    const driveKm = pick.alongKm - cursorKm;
    const arriveSoc = Math.max(minSoc, socAfterDrive(soc, driveKm, kmPerPercent));
    const departSoc = Math.max(arriveSoc, Math.min(100, chargeTargetSoc));

    stops.push({
      order: stops.length + 1,
      stationId: pick.id,
      title: pick.title,
      brand: pick.brand,
      lat: pick.lat,
      lng: pick.lng,
      alongRouteKm: Math.round(pick.alongKm * 10) / 10,
      arriveSoc: Math.round(arriveSoc),
      departSoc: Math.round(departSoc),
      available: pick.available,
    });

    cursorKm = pick.alongKm;
    soc = departSoc;
  }

  return {
    ok: false,
    error: "Çok fazla şarj durağı gerekti; rota planlanamadı.",
    effectiveWltpKm,
    totalDistanceKm,
    durationSec: input.durationSec,
    stops,
    estimatedArrivalSoc: Math.round(soc),
    coords,
  };
}

export function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h <= 0) return `${m} dk`;
  return `${h} sa ${m} dk`;
}

export type { LatLng };
