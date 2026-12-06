import { cumulativeDistancesKm, distanceToPolylineMeters } from "@/lib/geo";
import { getSpecs, type StationSpecs } from "@/lib/station-specs";
import type { StationSummary } from "@/lib/types";

/**
 * Tercihli ve düzenlenebilir rota motoru.
 *
 * - Strateji: auto (eski davranış), fastest, cheapest, comfort
 * - Soket filtresi: any, dc, ac
 * - Kullanıcının sabitlediği şarj durakları (locked) ve ara duraklar (waypoint)
 * - fill=false: kullanıcının listesini olduğu gibi simüle eder (uyarılarla)
 */

export type RouteStrategy = "auto" | "fastest" | "cheapest" | "comfort";
export type SocketFilter = "any" | "dc" | "ac";

export const STRATEGIES: RouteStrategy[] = ["auto", "fastest", "cheapest", "comfort"];
export const SOCKET_FILTERS: SocketFilter[] = ["any", "dc", "ac"];

export type ViaItem =
  | { kind: "charge"; stationId: number }
  | { kind: "waypoint"; lat: number; lng: number; label: string };

export type EngineStop = {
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
  /** Kullanıcı seçti / sabitledi */
  locked?: boolean;
  socketType?: "DC" | "AC" | null;
  powerKw?: number | null;
  pricePerKwh?: number | null;
  chargeMin?: number | null;
  cost?: number | null;
  warning?: string | null;
};

export type EngineWaypoint = {
  label: string;
  lat: number;
  lng: number;
  alongRouteKm: number;
  arriveSoc: number;
  warning?: string | null;
};

export type EngineResult = {
  ok: boolean;
  error?: string;
  effectiveWltpKm: number;
  totalDistanceKm: number;
  durationSec: number;
  stops: EngineStop[];
  waypoints: EngineWaypoint[];
  estimatedArrivalSoc: number;
  coords: [number, number][];
  warnings: string[];
  chargeTimeSec: number;
  chargeCost: number | null;
};

type Corridor = StationSummary & { alongKm: number; offsetM: number };

const CORRIDOR_M = 8000;
const CAR_DC_KW = 150;
const CAR_AC_KW = 11;

function bbox(coords: [number, number][], padDeg: number) {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of coords) {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLng: minLng - padDeg, maxLng: maxLng + padDeg, minLat: minLat - padDeg, maxLat: maxLat + padDeg };
}

/** Projeksiyon için çizgiyi seyreltir (hız için; ~300 m çözünürlük yeterli). */
function thin(coords: [number, number][], max = 2500) {
  if (coords.length <= max) return coords;
  const step = Math.ceil(coords.length / max);
  const out = coords.filter((_, i) => i % step === 0);
  out.push(coords[coords.length - 1]);
  return out;
}

/** Rotanın koridorundaki istasyonlar (rota boyunca km ile). */
export function corridorStations(stations: StationSummary[], coords: [number, number][], corridorM = CORRIDOR_M): Corridor[] {
  const line = thin(coords);
  const b = bbox(line, corridorM / 90000);
  const out: Corridor[] = [];
  for (const s of stations) {
    if (s.lng < b.minLng || s.lng > b.maxLng || s.lat < b.minLat || s.lat > b.maxLat) continue;
    const { distance, alongKmApprox } = distanceToPolylineMeters({ lat: s.lat, lng: s.lng }, line);
    if (distance <= corridorM) out.push({ ...s, alongKm: alongKmApprox, offsetM: distance });
  }
  return out.sort((a, b) => a.alongKm - b.alongKm);
}

export function projectAlong(p: { lat: number; lng: number }, coords: [number, number][]) {
  return distanceToPolylineMeters(p, thin(coords));
}

type Params = { minSoc: number; reach: number; chargeTarget: number; endSoc: number; trimLast: boolean };

function strategyParams(strategy: RouteStrategy, chargeTarget: number, endSoc: number): Params {
  switch (strategy) {
    case "fastest":
      // Batarya %80 üstünde yavaş şarj olur; kısa ve sık DC molaları daha hızlıdır
      return { minSoc: 10, reach: 0.95, chargeTarget: Math.min(chargeTarget, 80), endSoc, trimLast: true };
    case "cheapest":
      return { minSoc: 10, reach: 0.95, chargeTarget, endSoc, trimLast: true };
    case "comfort":
      // Bataryayı hiç zorlamayan, bol tamponlu plan
      return {
        minSoc: 20,
        reach: 0.72,
        chargeTarget: Math.max(chargeTarget, 85),
        endSoc: Math.max(endSoc, 20),
        trimLast: false,
      };
    default:
      return { minSoc: 12, reach: 0.92, chargeTarget, endSoc, trimLast: false };
  }
}

/** İstasyonda kullanılacak soket (filtre ve stratejiye göre). */
function pickSocket(spec: StationSpecs | undefined, filter: SocketFilter, strategy: RouteStrategy) {
  if (!spec) return { type: null as "DC" | "AC" | null, kw: null as number | null, price: null as number | null };
  const dc = { type: "DC" as const, kw: spec.dcKw, price: spec.dcPrice };
  const ac = { type: "AC" as const, kw: spec.acKw, price: spec.acPrice };
  if (filter === "dc") return spec.dcCount ? dc : { type: null, kw: null, price: null };
  if (filter === "ac") return spec.acCount ? ac : { type: null, kw: null, price: null };
  if (strategy === "cheapest" && spec.acCount && spec.dcCount && ac.price != null && dc.price != null && ac.price < dc.price) {
    // AC daha ucuz olsa da yolculukta saatler sürer; yalnızca fark büyükse AC
    return ac.price < dc.price * 0.6 ? ac : dc;
  }
  return spec.dcCount ? dc : spec.acCount ? ac : { type: null, kw: null, price: null };
}

function effectiveKw(type: "DC" | "AC" | null, kw: number | null) {
  if (!type || !kw) return null;
  return type === "DC" ? Math.min(kw, CAR_DC_KW) * 0.72 : Math.min(kw, CAR_AC_KW) * 0.92;
}

function matchesFilter(spec: StationSpecs | undefined, filter: SocketFilter) {
  if (filter === "any") return true;
  if (!spec) return false;
  return filter === "dc" ? spec.dcCount > 0 : spec.acCount > 0;
}

function score(c: Corridor, spec: StationSpecs | undefined, cursorKm: number, strategy: RouteStrategy, filter: SocketFilter, medianPrice: number) {
  const progress = c.alongKm - cursorKm;
  const detourKm = (c.offsetM / 1000) * 2;
  const sock = pickSocket(spec, filter, strategy);
  const kw = sock.kw ?? 22;
  const price = sock.price ?? medianPrice;
  const avail = c.available ? 1 : 0;
  const sockets = spec ? spec.dcCount + spec.acCount : 2;
  switch (strategy) {
    case "fastest":
      return progress - detourKm * 1.5 + Math.min(kw, CAR_DC_KW) * 0.9 + avail * 25 - (spec ? 0 : 40);
    case "cheapest":
      return progress * 0.45 - detourKm - price * 22 + avail * 12 - (sock.price == null ? 25 : 0);
    case "comfort":
      return progress * 0.5 - detourKm * 2 + avail * 45 + Math.min(sockets, 8) * 4 + Math.min(kw, CAR_DC_KW) * 0.3;
    default: {
      return progress + avail * 1000 - c.offsetM / 1000;
    }
  }
}

export type EngineInput = {
  coords: [number, number][];
  distanceKm: number;
  durationSec: number;
  wltpKm: number;
  batteryKwh?: number | null;
  startSoc: number;
  endSoc: number;
  chargeTargetSoc: number;
  stations: StationSummary[];
  /** Tüm istasyonlar (sabitlenmiş durakları bulmak için; filtre dışı olabilir) */
  allStations: StationSummary[];
  strategy: RouteStrategy;
  socketFilter: SocketFilter;
  via: ViaItem[];
  /** false: verilen durakları aynen simüle et, otomatik durak ekleme */
  fill: boolean;
  wltpFactor?: number;
};

const round = (n: number) => Math.round(n);

export async function runEngine(input: EngineInput): Promise<EngineResult> {
  const effectiveWltpKm = Math.max(1, input.wltpKm * (input.wltpFactor ?? 0.85));
  const kmPerPct = effectiveWltpKm / 100;
  const batteryKwh = input.batteryKwh && input.batteryKwh > 10 ? input.batteryKwh : input.wltpKm * 0.165;
  const p = strategyParams(input.strategy, input.chargeTargetSoc, input.endSoc);
  const coords = input.coords;
  const total = input.distanceKm || cumulativeDistancesKm(coords).at(-1) || 0;
  const warnings: string[] = [];

  const empty = (error: string): EngineResult => ({
    ok: false,
    error,
    effectiveWltpKm,
    totalDistanceKm: total,
    durationSec: input.durationSec,
    stops: [],
    waypoints: [],
    estimatedArrivalSoc: input.startSoc,
    coords,
    warnings,
    chargeTimeSec: 0,
    chargeCost: null,
  });
  if (coords.length < 2) return empty("Rota geometrisi geçersiz");

  // Sabit noktaları rota üzerine yerleştir
  const byId = new Map(input.allStations.map((s) => [s.id, s]));
  type Fixed =
    | { kind: "charge"; along: number; station: StationSummary }
    | { kind: "waypoint"; along: number; lat: number; lng: number; label: string };
  const fixed: Fixed[] = [];
  for (const v of input.via) {
    if (v.kind === "charge") {
      const st = byId.get(v.stationId);
      if (!st) {
        warnings.push(`#${v.stationId} numaralı istasyon artık listede yok, çıkarıldı.`);
        continue;
      }
      fixed.push({ kind: "charge", along: projectAlong(st, coords).alongKmApprox, station: st });
    } else {
      fixed.push({ ...v, along: projectAlong(v, coords).alongKmApprox });
    }
  }
  fixed.sort((a, b) => a.along - b.along);

  const corridor = input.fill ? corridorStations(input.stations, coords) : [];
  const needSpecs = input.strategy !== "auto" || input.socketFilter !== "any";
  const specIds = new Set<number>(fixed.filter((f) => f.kind === "charge").map((f) => (f as { station: StationSummary }).station.id));
  const specs = new Map<number, StationSpecs>();
  const loadSpecs = async (ids: number[], budgetMs: number) => {
    const want = ids.filter((id) => !specs.has(id));
    if (!want.length) return;
    const got = await getSpecs(want, { budgetMs, maxFetch: 45 });
    got.forEach((v, k) => specs.set(k, v));
  };
  await loadSpecs([...specIds], 6000);

  const prices = () => {
    const all = [...specs.values()].flatMap((s) => [s.dcPrice, s.acPrice]).filter((x): x is number => x != null).sort((a, b) => a - b);
    return all.length ? all[Math.floor(all.length / 2)] : 10;
  };

  const stops: EngineStop[] = [];
  const waypoints: EngineWaypoint[] = [];
  let cursor = 0;
  let soc = input.startSoc;
  let fi = 0;
  let guard = 0;
  let chargeTimeSec = 0;
  let chargeCost = 0;
  let costKnown = true;
  const deadline = Date.now() + 20000;

  let unverified = false;
  const addStop = (st: StationSummary, along: number, arrive: number, depart: number, locked: boolean) => {
    const spec = specs.get(st.id);
    const sock = pickSocket(spec, input.socketFilter, input.strategy);
    const kw = effectiveKw(sock.type, sock.kw);
    const energy = (Math.max(0, depart - arrive) / 100) * batteryKwh;
    const chargeMin = kw ? Math.round((energy / kw) * 60) : null;
    const cost = sock.price != null ? Math.round(energy * sock.price) : null;
    if (chargeMin != null) chargeTimeSec += chargeMin * 60;
    if (cost != null) chargeCost += cost;
    else if (energy > 0) costKnown = false;
    let warning: string | null = null;
    if (!spec && input.socketFilter !== "any") {
      warning = `Soket tipi doğrulanamadı; ${input.socketFilter === "dc" ? "DC" : "AC"} soket olduğunu istasyonda kontrol et`;
    } else if (spec && !matchesFilter(spec, input.socketFilter)) {
      warning = input.socketFilter === "dc" ? "Bu istasyonda DC soket yok" : "Bu istasyonda AC soket yok";
    } else if (!st.available) {
      warning = "Şu an müsait soket görünmüyor";
    }
    stops.push({
      order: stops.length + 1,
      stationId: st.id,
      title: st.title,
      brand: st.brand,
      lat: st.lat,
      lng: st.lng,
      alongRouteKm: Math.round(along * 10) / 10,
      arriveSoc: round(arrive),
      departSoc: round(depart),
      available: st.available,
      locked,
      socketType: sock.type,
      powerKw: sock.kw,
      pricePerKwh: sock.price,
      chargeMin,
      cost,
      warning,
    });
  };

  /** Bir durakta ne kadar şarj edilmeli: sonraki hedefe yetecek kadar (trim) ya da hedef yüzdeye. */
  const departFor = (arrive: number, fromKm: number) => {
    let depart = Math.max(arrive, p.chargeTarget);
    if (p.trimLast) {
      const nextLock = fixed.slice(fi).find((f) => f.kind === "charge" && f.along > fromKm);
      const legEnd = nextLock ? nextLock.along : total;
      const floor = nextLock ? p.minSoc : Math.max(p.endSoc, p.minSoc);
      const need = floor + (legEnd - fromKm) / kmPerPct + 5;
      if (need <= p.chargeTarget) depart = Math.max(arrive, Math.min(depart, Math.ceil(need)));
    }
    return Math.min(100, depart);
  };

  while (guard++ < 40) {
    // Sıradaki sabit nokta (ara durak ya da sabit şarj durağı)
    const next = fixed[fi];
    const targetKm = next ? next.along : total;
    const targetFloor = next ? (next.kind === "charge" ? p.minSoc : p.minSoc) : Math.max(p.endSoc, p.minSoc);
    const socAtTarget = soc - (targetKm - cursor) / kmPerPct;

    if (!input.fill || socAtTarget >= targetFloor) {
      // Doğrudan ulaşılabiliyor (ya da manuel modda olduğu gibi gidiyoruz)
      if (!next) {
        if (socAtTarget < Math.max(input.endSoc, 0)) {
          warnings.push(
            socAtTarget < 3
              ? "Bu planla hedefe ulaşmadan batarya bitiyor. Bir şarj durağı ekle ya da otomatik düzelt."
              : `Varışta batarya %${round(socAtTarget)} olur; hedeflediğin %${input.endSoc} altında.`,
          );
        }
        const chargeTotal = chargeTimeSec;
        if (unverified || (needSpecs && stops.some((x) => !specs.has(x.stationId)))) {
          warnings.push("İstasyon detay servisi (EPDK) şu an yavaş yanıt veriyor; bazı duraklarda soket tipi, güç ve fiyat doğrulanamadı.");
        }
        return {
          ok: true,
          effectiveWltpKm,
          totalDistanceKm: total,
          durationSec: input.durationSec,
          stops,
          waypoints,
          estimatedArrivalSoc: round(socAtTarget),
          coords,
          warnings,
          chargeTimeSec: chargeTotal,
          chargeCost: costKnown && stops.length ? chargeCost : stops.length ? null : 0,
        };
      }
      const arrive = socAtTarget;
      const lowWarn = arrive < 3 ? "Bu noktaya varmadan batarya bitiyor" : arrive < 8 ? `Varışta batarya kritik (%${round(arrive)})` : null;
      if (next.kind === "charge") {
        const depart = departFor(Math.max(arrive, 0), next.along);
        addStop(next.station, next.along, Math.max(arrive, 0), depart, true);
        if (lowWarn) {
          stops[stops.length - 1].warning = lowWarn;
          warnings.push(`${next.station.title}: ${lowWarn.toLocaleLowerCase("tr-TR")}.`);
        }
        soc = depart;
      } else {
        waypoints.push({
          label: next.label,
          lat: next.lat,
          lng: next.lng,
          alongRouteKm: Math.round(next.along * 10) / 10,
          arriveSoc: round(Math.max(arrive, 0)),
          warning: lowWarn,
        });
        if (lowWarn) warnings.push(`${next.label}: ${lowWarn.toLocaleLowerCase("tr-TR")}.`);
        soc = Math.max(arrive, 0);
      }
      cursor = next.along;
      fi++;
      continue;
    }

    // Otomatik şarj durağı gerekiyor
    const maxDrive = Math.max(0, (soc - p.minSoc) * kmPerPct);
    if (maxDrive < 5) {
      return {
        ...empty(
          stops.length
            ? "Seçtiğin duraklarla devam edecek kadar batarya kalmıyor. Bir durağı değiştir ya da başlangıç şarjını yükselt."
            : "Başlangıç şarjı bu rota için yetersiz. Başlangıç yüzdesini yükseltin veya daha yakın bir hedef seçin.",
        ),
        stops,
        waypoints,
      };
    }
    const from = cursor + 3;
    const to = Math.min(cursor + maxDrive * p.reach, targetKm - 1);
    let pool = corridor.filter((c) => c.alongKm >= from && c.alongKm <= to && !stops.some((s) => s.stationId === c.id));
    if (needSpecs && pool.length) {
      // Önce en umut verici adaylar (ileride olan, müsait) için özellikleri getir
      const ranked = [...pool].sort((a, b) => Number(b.available) - Number(a.available) || b.alongKm - a.alongKm);
      await loadSpecs(ranked.slice(0, 45).map((c) => c.id), Math.max(1500, Math.min(8000, deadline - Date.now())));
      if (input.socketFilter !== "any") {
        const ok = pool.filter((c) => matchesFilter(specs.get(c.id), input.socketFilter));
        if (ok.length) pool = ok;
        else {
          // Soket bilgisi alınamayan istasyonlar: filtreyi kesin doğrulayamıyoruz, uyarıyla kullan
          const unknown = pool.filter((c) => !specs.has(c.id));
          pool = unknown;
          if (unknown.length) unverified = true;
        }
      }
    }
    // Hızlı modda bilinen DC istasyon varsa AC'leri dışarıda bırak
    if (input.strategy === "fastest" && input.socketFilter === "any") {
      const dc = pool.filter((c) => (specs.get(c.id)?.dcKw ?? 0) >= 40);
      if (dc.length) pool = dc;
    }
    if (!pool.length) {
      const what =
        input.socketFilter === "dc" ? "DC " : input.socketFilter === "ac" ? "AC " : "";
      return {
        ...empty(
          next
            ? `${next.kind === "charge" ? next.station.title : next.label} öncesinde menzile uygun ${what}şarj istasyonu bulunamadı.`
            : `Rota üzerinde menzile uygun ${what}şarj istasyonu bulunamadı. Soket filtresini genişletmeyi dene.`,
        ),
        stops,
        waypoints,
      };
    }
    const median = prices();
    let pick: Corridor;
    if (input.strategy === "auto" && !needSpecs) {
      const best = pool.filter((c) => c.available === pool.some((x) => x.available));
      best.sort((a, b) => b.alongKm - a.alongKm || a.offsetM - b.offsetM);
      pick = best[0];
    } else {
      pick = pool.reduce((best, c) =>
        score(c, specs.get(c.id), cursor, input.strategy, input.socketFilter, median) >
        score(best, specs.get(best.id), cursor, input.strategy, input.socketFilter, median)
          ? c
          : best,
      );
    }
    if (needSpecs && !specs.has(pick.id)) await loadSpecs([pick.id], 2500);
    const arrive = Math.max(p.minSoc, soc - (pick.alongKm - cursor) / kmPerPct);
    const depart = departFor(arrive, pick.alongKm);
    addStop(pick, pick.alongKm, arrive, depart, false);
    cursor = pick.alongKm;
    soc = depart;
  }
  return { ...empty("Çok fazla durak gerekti; rota planlanamadı."), stops, waypoints };
}
