import type { StationSummary } from "@/lib/types";

function normalizeBrand(name: string) {
  return name.trim().toLocaleLowerCase("tr-TR");
}

export function filterStationsByBrands(
  stations: StationSummary[],
  brands: string[] | undefined,
) {
  if (!brands?.length) return stations;
  const wanted = new Set(brands.map(normalizeBrand).filter(Boolean));
  if (!wanted.size) return stations;
  return stations.filter((s) => wanted.has(normalizeBrand(s.brand)));
}

export function uniqueStopBrands(
  stops: Array<{ brand: string }>,
): string[] {
  return Array.from(
    new Set(stops.map((s) => s.brand.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "tr"));
}
