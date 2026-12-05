import { NextRequest, NextResponse } from "next/server";
import { getStations } from "@/lib/epdk";
import { prisma } from "@/lib/prisma";

function norm(s: string) {
  return s.toLocaleLowerCase("tr-TR");
}

/**
 * Gönderiye istasyon ya da firma etiketlemek için arama: /api/social/tags?q=zes
 * lat/lng verilirse yakındaki istasyonlar öne alınır.
 */
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = norm((sp.get("q") ?? "").trim()).slice(0, 60);
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && sp.get("lat") !== null;

  const [{ stations }, brands] = await Promise.all([
    getStations().catch(() => ({ stations: [] as Awaited<ReturnType<typeof getStations>>["stations"] })),
    prisma.chargingBrand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const dist = (s: { lat: number; lng: number }) =>
    hasGeo ? (s.lat - lat) ** 2 + ((s.lng - lng) * Math.cos((lat * Math.PI) / 180)) ** 2 : 0;

  let matched = q
    ? stations.filter((s) => norm(s.title).includes(q) || norm(s.brand).includes(q))
    : hasGeo
      ? stations
      : [];
  matched = [...matched].sort((a, b) => dist(a) - dist(b)).slice(0, 10);

  return NextResponse.json({
    stations: matched.map((s) => ({ id: s.id, name: s.title, brand: s.brand || null })),
    brands: (q ? brands.filter((b) => norm(b.name).includes(q)) : brands.slice(0, 0)).slice(0, 8),
  });
}
