import { prisma } from "@/lib/prisma";
import { VEHICLE_CATALOG } from "@/lib/vehicle-catalog";

/** Araç kulübü: aynı marka + modele sahip sürücülerin topluluğu. */
export type Club = { key: string; brand: string; model: string; name: string };

export function clubKeyOf(brand: string, model: string) {
  return `${brand}-${model}`
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

let catalogClubs: Club[] | null = null;

/** Katalogdaki her marka + model bir kulüptür. */
export function allClubs(): Club[] {
  if (catalogClubs) return catalogClubs;
  const map = new Map<string, Club>();
  for (const v of VEHICLE_CATALOG) {
    const key = clubKeyOf(v.brand, v.model);
    if (!map.has(key)) map.set(key, { key, brand: v.brand, model: v.model, name: `${v.brand} ${v.model}` });
  }
  catalogClubs = [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "tr"));
  return catalogClubs;
}

export function findClub(key: string | null | undefined): Club | null {
  if (!key) return null;
  return allClubs().find((c) => c.key === key) ?? null;
}

/** Kulüp başına üye sayısı. */
export async function clubMemberCounts(keys?: string[]) {
  const rows = await prisma.clubMember.groupBy({
    by: ["clubKey"],
    where: keys ? { clubKey: { in: keys } } : undefined,
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.clubKey, r._count._all]));
}

/** Kullanıcının garajındaki araçlara göre önerilen kulüpler. */
export async function suggestedClubKeys(userId: string) {
  const vehicles = await prisma.userVehicle.findMany({ where: { userId }, select: { brand: true, model: true } });
  return [...new Set(vehicles.map((v) => clubKeyOf(v.brand, v.model)))].filter((k) => findClub(k));
}
