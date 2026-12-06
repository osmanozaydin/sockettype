import { execFile } from "child_process";
import { promises as fs } from "fs";
import path from "path";
import { promisify } from "util";
import type { StationDetail, StationSummary } from "./types";

const execFileAsync = promisify(execFile);

/** Orijinal mobil istemci isteği — domain/header değiştirilmez. */
const EPDK_BASE = "https://sarjtr.epdk.gov.tr:443/sarjet/api";
const CACHE_FILE = path.join(process.cwd(), "data", "stations-cache.json");
const CACHE_TTL_MS = 5 * 60 * 1000;

const EPDK_CURL_HEADERS = [
  "User-Agent: Dart/3.1 (dart:io)",
  "Accept-Encoding: gzip",
  "Host: sarjtr.epdk.gov.tr",
] as const;

type CacheState = {
  fetchedAt: number;
  stations: StationSummary[];
};

let memoryCache: CacheState | null = null;

async function epdkCurl(url: string, maxTimeSec = 60): Promise<string> {
  const args = [
    "-sS",
    "--fail",
    "--location",
    "--compressed",
    "--max-time",
    String(maxTimeSec),
    url,
  ];
  for (const header of EPDK_CURL_HEADERS) {
    args.push("-H", header);
  }

  try {
    const { stdout } = await execFileAsync("curl", args, {
      encoding: "utf8",
      maxBuffer: 32 * 1024 * 1024,
      windowsHide: true,
    });
    return stdout;
  } catch (error) {
    const err = error as Error & { stderr?: string; code?: number };
    throw new Error(
      `EPDK curl hatası: ${err.message}${err.stderr ? ` (${err.stderr.trim()})` : ""}`,
    );
  }
}

async function readDiskCache(): Promise<StationSummary[] | null> {
  try {
    const raw = await fs.readFile(CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as StationSummary[];
    if (!Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeDiskCache(stations: StationSummary[]) {
  await fs.mkdir(path.dirname(CACHE_FILE), { recursive: true });
  await fs.writeFile(CACHE_FILE, JSON.stringify(stations), "utf8");
}

async function fetchStationsFromEpdk(): Promise<StationSummary[]> {
  const raw = await epdkCurl(`${EPDK_BASE}/stations`);
  const parsed = JSON.parse(raw) as StationSummary[];
  if (!Array.isArray(parsed)) {
    throw new Error("EPDK stations yanıtı beklenen formatta değil");
  }
  return parsed;
}

const STALE_MAX_MS = 30 * 60 * 1000;
let refreshing: Promise<StationSummary[]> | null = null;

function refreshStations() {
  refreshing ??= fetchStationsFromEpdk()
    .then((stations) => {
      memoryCache = { stations, fetchedAt: Date.now() };
      void writeDiskCache(stations);
      return stations;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function getStations(force = false): Promise<{
  stations: StationSummary[];
  source: "memory" | "disk" | "live";
  fetchedAt: number;
}> {
  const now = Date.now();

  if (!force && memoryCache && now - memoryCache.fetchedAt < CACHE_TTL_MS) {
    return {
      stations: memoryCache.stations,
      source: "memory",
      fetchedAt: memoryCache.fetchedAt,
    };
  }

  // Önbellek biraz eskiyse beklemeden onu dön, tazelemeyi arka planda yap.
  // EPDK yavaşladığında (60 sn'ye varan yanıtlar) istekler bloklanmasın.
  if (!force && memoryCache && now - memoryCache.fetchedAt < STALE_MAX_MS) {
    void refreshStations().catch(() => undefined);
    return { stations: memoryCache.stations, source: "memory", fetchedAt: memoryCache.fetchedAt };
  }

  // Sunucu yeni açıldıysa (bellek boş) yakın tarihli disk önbelleğiyle hemen başla
  if (!force && !memoryCache) {
    const stat = await fs.stat(CACHE_FILE).catch(() => null);
    if (stat && now - stat.mtimeMs < STALE_MAX_MS) {
      const disk = await readDiskCache();
      if (disk?.length) {
        memoryCache = { stations: disk, fetchedAt: stat.mtimeMs };
        void refreshStations().catch(() => undefined);
        return { stations: disk, source: "disk", fetchedAt: stat.mtimeMs };
      }
    }
  }

  try {
    const stations = await refreshStations();
    return { stations, source: "live", fetchedAt: memoryCache?.fetchedAt ?? now };
  } catch (error) {
    const disk = await readDiskCache();
    if (disk) {
      memoryCache = { stations: disk, fetchedAt: now };
      return { stations: disk, source: "disk", fetchedAt: now };
    }
    throw error;
  }
}

function formatDetailTimestamp(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export async function getStationDetail(id: number, opts: { timeoutSec?: number } = {}): Promise<StationDetail> {
  const stamp = encodeURIComponent(formatDetailTimestamp());
  const raw = await epdkCurl(`${EPDK_BASE}/stations/id/${id}/${stamp}`, opts.timeoutSec ?? 60);
  return JSON.parse(raw) as StationDetail;
}

function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function filterStations(
  stations: StationSummary[],
  query: {
    q?: string;
    brand?: string;
    brands?: string;
    available?: string;
    green?: string;
    lat?: string;
    lng?: string;
    radiusKm?: string;
  },
) {
  const q = query.q?.trim().toLocaleLowerCase("tr-TR");
  const brand = query.brand?.trim();
  const brandSet = new Set(
    (query.brands ?? "")
      .split(",")
      .map((b) => b.trim().toLocaleLowerCase("tr-TR"))
      .filter(Boolean),
  );
  const available =
    query.available === "true"
      ? true
      : query.available === "false"
        ? false
        : undefined;
  const green = query.green?.trim().toLocaleUpperCase("tr-TR");
  const lat = query.lat != null ? Number(query.lat) : NaN;
  const lng = query.lng != null ? Number(query.lng) : NaN;
  const radiusKm =
    query.radiusKm != null && query.radiusKm !== ""
      ? Number(query.radiusKm)
      : NaN;
  const hasGeo =
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Number.isFinite(radiusKm) &&
    radiusKm > 0;

  return stations.filter((station) => {
    if (available !== undefined && station.available !== available) return false;
    if (green && station.green.toLocaleUpperCase("tr-TR") !== green)
      return false;
    if (
      brand &&
      station.brand.toLocaleLowerCase("tr-TR") !==
        brand.toLocaleLowerCase("tr-TR")
    ) {
      return false;
    }
    if (
      brandSet.size > 0 &&
      !brandSet.has(station.brand.toLocaleLowerCase("tr-TR"))
    ) {
      return false;
    }
    if (q) {
      const haystack = `${station.title} ${station.brand}`.toLocaleLowerCase(
        "tr-TR",
      );
      if (!haystack.includes(q)) return false;
    }
    if (hasGeo) {
      const d = haversineKm(
        { lat, lng },
        { lat: station.lat, lng: station.lng },
      );
      if (d > radiusKm) return false;
    }
    return true;
  });
}
