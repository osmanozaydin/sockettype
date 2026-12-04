import type { StationSummary } from "@/lib/types";

function normalizeBrand(name: string) {
  return name
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ")
    .replace(/[.’'`]/g, "");
}

/** Loose match: exact, or one contains the other (Tunçmatik vs Tuncmatik A.Ş.). */
export function brandsMatch(a: string, b: string) {
  const na = normalizeBrand(a);
  const nb = normalizeBrand(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;
  const compactA = na.replace(/[^a-z0-9ğüşıöç]/gi, "");
  const compactB = nb.replace(/[^a-z0-9ğüşıöç]/gi, "");
  return Boolean(compactA && compactB && (compactA === compactB || compactA.includes(compactB) || compactB.includes(compactA)));
}

export function filterStationsByBrands(
  stations: StationSummary[],
  brands: string[] | undefined,
) {
  if (!brands?.length) return stations;
  const wanted = brands.map((b) => b.trim()).filter(Boolean);
  if (!wanted.length) return stations;
  return stations.filter((s) =>
    wanted.some((brand) => brandsMatch(s.brand, brand)),
  );
}

export function uniqueStopBrands(
  stops: Array<{ brand: string }>,
): string[] {
  return Array.from(
    new Set(stops.map((s) => s.brand.trim()).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b, "tr"));
}
