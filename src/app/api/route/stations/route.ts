import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStations } from "@/lib/epdk";
import { corridorStations, SOCKET_FILTERS, type SocketFilter } from "@/lib/route-engine";
import { getSpecs } from "@/lib/station-specs";

const schema = z.object({
  /** Rota çizgisi [lng, lat] (istemci seyreltip gönderir) */
  coords: z.array(z.tuple([z.number(), z.number()])).min(2).max(3000),
  /** Bu km çevresindeki istasyonlar (durağı değiştirmek için) */
  aroundKm: z.number().min(0).optional(),
  windowKm: z.number().min(5).max(200).optional(),
  q: z.string().trim().max(80).optional(),
  socketFilter: z.enum(SOCKET_FILTERS as [SocketFilter, ...SocketFilter[]]).optional(),
  exclude: z.array(z.number().int()).max(30).optional(),
  limit: z.number().int().min(1).max(60).optional(),
});

/**
 * Rota koridorundaki şarj istasyonları: bir durağı değiştirmek ya da rotaya
 * yeni istasyon eklemek için. Soket tipi, güç ve fiyatla birlikte döner.
 */
export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const body = parsed.data;
  const { stations } = await getStations();
  const q = body.q?.toLocaleLowerCase("tr-TR");
  const exclude = new Set(body.exclude ?? []);
  let list = corridorStations(stations, body.coords as [number, number][], q ? 15000 : 8000).filter(
    (s) => !exclude.has(s.id) && (!q || `${s.title} ${s.brand}`.toLocaleLowerCase("tr-TR").includes(q)),
  );
  if (body.aroundKm != null) {
    const w = body.windowKm ?? 40;
    list = list
      .filter((s) => Math.abs(s.alongKm - body.aroundKm!) <= w)
      .sort((a, b) => Math.abs(a.alongKm - body.aroundKm!) - Math.abs(b.alongKm - body.aroundKm!));
  }
  // Önce ana yola yakın ve müsait olanlar
  list = list
    .sort((a, b) => Number(b.available) - Number(a.available) || a.offsetM - b.offsetM)
    .slice(0, Math.min(150, (body.limit ?? 40) * 3));
  const specs = await getSpecs(
    list.map((s) => s.id),
    { budgetMs: 7000, maxFetch: 50 },
  );
  const filter = body.socketFilter ?? "any";
  const out = list
    .map((s) => {
      const sp = specs.get(s.id);
      return {
        id: s.id,
        title: s.title,
        brand: s.brand,
        lat: s.lat,
        lng: s.lng,
        available: s.available,
        alongKm: Math.round(s.alongKm * 10) / 10,
        offsetKm: Math.round(s.offsetM / 100) / 10,
        dcKw: sp?.dcKw ?? null,
        acKw: sp?.acKw ?? null,
        dcPrice: sp?.dcPrice ?? null,
        acPrice: sp?.acPrice ?? null,
        known: Boolean(sp),
      };
    })
    .filter((s) => filter === "any" || !s.known || (filter === "dc" ? (s.dcKw ?? 0) > 0 : (s.acKw ?? 0) > 0))
    .sort((a, b) => a.alongKm - b.alongKm)
    .slice(0, body.limit ?? 40);
  return NextResponse.json({ stations: out });
}
