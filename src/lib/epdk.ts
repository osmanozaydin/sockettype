import { promises as fs } from "fs";
import path from "path";
import type { StationDetail, StationSummary } from "./types";

const EPDK_BASE = "https://sarjtr.epdk.gov.tr/sarjet/api";
const CACHE_FILE = path.join(process.cwd(), "data", "stations-cache.json");
const CACHE_TTL_MS = 30 * 60 * 1000;

const EPDK_HEADERS = {
  "User-Agent": "Dart/3.1 (dart:io)",
  Accept: "application/json",
  "Accept-Encoding": "gzip",
  Host: "sarjtr.epdk.gov.tr",
};

type CacheState = {
  fetchedAt: number;
  stations: StationSummary[];
};

let memoryCache: CacheState | null = null;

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
  const res = await fetch(`${EPDK_BASE}/stations`, {
    headers: EPDK_HEADERS,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`EPDK stations hatası: ${res.status}`);
  }

  return (await res.json()) as StationSummary[];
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

  try {
    const stations = await fetchStationsFromEpdk();
    memoryCache = { stations, fetchedAt: now };
    void writeDiskCache(stations);
    return { stations, source: "live", fetchedAt: now };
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

export async function getStationDetail(id: number): Promise<StationDetail> {
  const stamp = encodeURIComponent(formatDetailTimestamp());
  const res = await fetch(`${EPDK_BASE}/stations/id/${id}/${stamp}`, {
    headers: EPDK_HEADERS,
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`EPDK station detail hatası: ${res.status}`);
  }

  return (await res.json()) as StationDetail;
}

export function filterStations(
  stations: StationSummary[],
  query: {
    q?: string;
    brand?: string;
    available?: string;
    green?: string;
  },
) {
  const q = query.q?.trim().toLocaleLowerCase("tr-TR");
  const brand = query.brand?.trim();
  const available =
    query.available === "true"
      ? true
      : query.available === "false"
        ? false
        : undefined;
  const green = query.green?.trim().toLocaleUpperCase("tr-TR");

  return stations.filter((station) => {
    if (available !== undefined && station.available !== available) return false;
    if (green && station.green.toLocaleUpperCase("tr-TR") !== green)
      return false;
    if (brand && station.brand.toLocaleLowerCase("tr-TR") !== brand.toLocaleLowerCase("tr-TR"))
      return false;
    if (q) {
      const haystack = `${station.title} ${station.brand}`.toLocaleLowerCase("tr-TR");
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}
