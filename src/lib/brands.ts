import { promises as fs } from "fs";
import path from "path";
import { getStations } from "@/lib/epdk";
import { prisma } from "@/lib/prisma";
import type { StationSummary } from "@/lib/types";

const CACHE_FILE = path.join(process.cwd(), "data", "stations-cache.json");

function uniqueBrandNames(stations: StationSummary[]) {
  return Array.from(
    new Set(
      stations
        .map((s) => (typeof s.brand === "string" ? s.brand.trim() : ""))
        .filter(Boolean),
    ),
  );
}

async function loadStationsForBrands(): Promise<StationSummary[]> {
  try {
    const { stations } = await getStations();
    if (stations.length > 0) return stations;
  } catch (error) {
    console.error("getStations failed during brand sync", error);
  }

  try {
    const raw = await fs.readFile(CACHE_FILE, "utf8");
    const parsed = JSON.parse(raw) as StationSummary[];
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch (error) {
    console.error("stations disk cache unavailable for brand sync", error);
  }

  throw new Error("İstasyon verisi bulunamadı; markalar senkronize edilemedi");
}

export async function syncChargingBrands() {
  const stations = await loadStationsForBrands();
  const names = uniqueBrandNames(stations);

  if (names.length > 0) {
    await prisma.chargingBrand.createMany({
      data: names.map((name) => ({ name })),
      skipDuplicates: true,
    });
  }

  return prisma.chargingBrand.findMany({
    orderBy: { name: "asc" },
  });
}

export async function ensureBrandsSynced() {
  const count = await prisma.chargingBrand.count();
  if (count === 0) {
    return syncChargingBrands();
  }
  return prisma.chargingBrand.findMany({ orderBy: { name: "asc" } });
}
