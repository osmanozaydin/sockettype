import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAppSettings } from "@/lib/app-settings";
import { getSessionUser } from "@/lib/auth";
import { filterStationsByBrands, uniqueStopBrands } from "@/lib/brand-filter";
import { getStations } from "@/lib/epdk";
import { evrenConfigured } from "@/lib/evren";
import { fetchOsrmRoute } from "@/lib/osrm";
import { prisma } from "@/lib/prisma";
import { planChargingRoute } from "@/lib/route-planner";
import { smartPlanChargingRoute } from "@/lib/smart-route";
import { runEngine, SOCKET_FILTERS, STRATEGIES, type RouteStrategy, type SocketFilter, type ViaItem } from "@/lib/route-engine";
import { findCatalogItem } from "@/lib/vehicle-catalog";

const viaSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("charge"), stationId: z.number().int().positive() }),
  z.object({
    kind: z.literal("waypoint"),
    lat: z.number(),
    lng: z.number(),
    label: z.string().trim().min(1).max(160),
  }),
]);

const schema = z.object({
  origin: z.object({
    lat: z.number(),
    lng: z.number(),
    label: z.string().optional(),
  }),
  destination: z.object({
    lat: z.number(),
    lng: z.number(),
    label: z.string().optional(),
  }),
  wltpKm: z.number().positive(),
  startSoc: z.number().min(5).max(100),
  endSoc: z.number().min(5).max(100),
  chargeTargetSoc: z.number().min(40).max(100).optional(),
  preferredBrands: z.array(z.string()).optional(),
  allowOtherBrands: z.boolean().optional(),
  useLlm: z.boolean().optional(),
  /** auto | fastest | cheapest | comfort (yoksa kullanıcının varsayılanı) */
  strategy: z.enum(STRATEGIES as [RouteStrategy, ...RouteStrategy[]]).optional(),
  /** any | dc | ac (yoksa kullanıcının varsayılanı) */
  socketFilter: z.enum(SOCKET_FILTERS as [SocketFilter, ...SocketFilter[]]).optional(),
  /** Kullanıcının sıraladığı şarj durakları ve ara duraklar */
  via: z.array(viaSchema).max(12).optional(),
  /** false: duraklar aynen kullanılır (otomatik durak eklenmez) */
  fill: z.boolean().optional(),
  catalogId: z.string().max(80).optional(),
  batteryKwh: z.number().positive().max(250).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const sessionUser = await getSessionUser();
    let dbFavoriteBrands: string[] = [];
    const userSettings = sessionUser
      ? await prisma.userSettings.findUnique({ where: { userId: sessionUser.id } })
      : null;
    const strategy: RouteStrategy =
      body.strategy ?? (STRATEGIES.includes(userSettings?.routeStrategy as RouteStrategy) ? (userSettings!.routeStrategy as RouteStrategy) : "auto");
    const socketFilter: SocketFilter =
      body.socketFilter ?? (SOCKET_FILTERS.includes(userSettings?.socketFilter as SocketFilter) ? (userSettings!.socketFilter as SocketFilter) : "any");
    const via: ViaItem[] = body.via ?? [];
    const fill = body.fill !== false;
    const advanced = strategy !== "auto" || socketFilter !== "any" || via.length > 0 || !fill;
    if (sessionUser) {
      const rows = await prisma.userFavoriteBrand.findMany({
        where: { userId: sessionUser.id },
        include: { brand: true },
      });
      dbFavoriteBrands = rows.map((r) => r.brand.name);
    }
    const preferredBrands = Array.from(
      new Set(
        [...(body.preferredBrands ?? []), ...dbFavoriteBrands]
          .map((b) => b.trim())
          .filter(Boolean),
      ),
    );
    const allowOtherBrands = body.allowOtherBrands === true;
    const appSettings = await getAppSettings().catch(() => null);
    const useLlm =
      body.useLlm ??
      (Boolean(appSettings?.llm.enabled) &&
        evrenConfigured() &&
        Boolean(appSettings?.llm.useDeepSeekTools || appSettings?.llm.useLayaGate));
    const chargeTargetSoc = body.chargeTargetSoc ?? 80;
    const routeUsesFavoriteBrands =
      appSettings?.mobile.routeUsesFavoriteBrands !== false;

    const { stations: allStations } = await getStations();
    const stationById = new Map(allStations.map((s) => [s.id, s]));
    const viaPoints = via
      .map((v) => (v.kind === "waypoint" ? { lat: v.lat, lng: v.lng } : stationById.get(v.stationId)))
      .filter((p): p is { lat: number; lng: number } => Boolean(p))
      .map((p) => ({ lat: p.lat, lng: p.lng }));
    const base = await fetchOsrmRoute([body.origin, ...viaPoints, body.destination]);

    const preferredStations = filterStationsByBrands(
      allStations,
      preferredBrands,
    );
    const restrictToPreferred =
      routeUsesFavoriteBrands &&
      preferredBrands.length > 0 &&
      !allowOtherBrands;

    if (restrictToPreferred && fill) {
      const preferredPlan = planChargingRoute({
        coords: base.coords,
        distanceKm: base.distanceKm,
        durationSec: base.durationSec,
        wltpKm: body.wltpKm,
        startSoc: body.startSoc,
        endSoc: body.endSoc,
        chargeTargetSoc,
        stations: preferredStations,
      });

      if (!preferredPlan.ok) {
        return NextResponse.json({
          ...preferredPlan,
          ok: false,
          code: "NEEDS_OTHER_BRANDS",
          error:
            preferredPlan.error?.includes("şarj istasyonu")
              ? "Favori firmaların istasyonlarıyla bu rota kurulamadı. Diğer firmalarla rota oluşturayım mı?"
              : `${preferredPlan.error ?? "Favori markalarla plan oluşturulamadı"} Diğer firmalarla denemek ister misin?`,
          preferredBrands,
          brandMode: "preferred",
          usedBrands: uniqueStopBrands(preferredPlan.stops),
          origin: body.origin,
          destination: body.destination,
          startSoc: body.startSoc,
          endSoc: body.endSoc,
          chargeTargetSoc,
          llmUsed: false,
        });
      }
    }

    const brandMode = restrictToPreferred ? "preferred" : "all";
    const stationPool = restrictToPreferred
      ? preferredStations
      : allStations;

    const batteryKwh = body.batteryKwh ?? (body.catalogId ? findCatalogItem(body.catalogId)?.batteryKwh : undefined) ?? null;
    const engine = advanced
      ? await runEngine({
          coords: base.coords,
          distanceKm: base.distanceKm,
          durationSec: base.durationSec,
          wltpKm: body.wltpKm,
          batteryKwh,
          startSoc: body.startSoc,
          endSoc: body.endSoc,
          chargeTargetSoc,
          stations: stationPool,
          allStations,
          strategy,
          socketFilter,
          via,
          fill,
        })
      : null;

    if (engine && !engine.ok && restrictToPreferred && fill) {
      return NextResponse.json({
        ...engine,
        code: "NEEDS_OTHER_BRANDS",
        error: `${engine.error ?? "Favori firmalarla plan oluşturulamadı."} Diğer firmalarla denemek ister misin?`,
        preferredBrands,
        brandMode: "preferred",
        usedBrands: uniqueStopBrands(engine.stops),
        origin: body.origin,
        destination: body.destination,
        startSoc: body.startSoc,
        endSoc: body.endSoc,
        chargeTargetSoc,
        strategy,
        socketFilter,
        llmUsed: false,
      });
    }

    const plan = engine
      ? { ...engine, llmUsed: false as const }
      : useLlm
      ? await smartPlanChargingRoute({
          coords: base.coords,
          distanceKm: base.distanceKm,
          durationSec: base.durationSec,
          wltpKm: body.wltpKm,
          startSoc: body.startSoc,
          endSoc: body.endSoc,
          chargeTargetSoc,
          stations: stationPool,
          preferredBrands,
          brandMode,
        })
      : {
          ...planChargingRoute({
            coords: base.coords,
            distanceKm: base.distanceKm,
            durationSec: base.durationSec,
            wltpKm: body.wltpKm,
            startSoc: body.startSoc,
            endSoc: body.endSoc,
            chargeTargetSoc,
            stations: stationPool,
          }),
          llmUsed: false as const,
        };

    let finalCoords = plan.coords;
    let finalDistance = plan.totalDistanceKm;
    let finalDuration = plan.durationSec;

    const waypoints = engine?.waypoints ?? [];
    const needsReroute = plan.ok && plan.stops.length > 0 && (!engine || plan.stops.some((s) => !("locked" in s) || !s.locked));
    if (needsReroute) {
      try {
        const points = [
          ...plan.stops.map((s) => ({ lat: s.lat, lng: s.lng, along: s.alongRouteKm })),
          ...waypoints.map((w) => ({ lat: w.lat, lng: w.lng, along: w.alongRouteKm })),
        ].sort((a, b) => a.along - b.along);
        const withStops = await fetchOsrmRoute([
          body.origin,
          ...points.map((p) => ({ lat: p.lat, lng: p.lng })),
          body.destination,
        ]);
        finalCoords = withStops.coords;
        finalDistance = withStops.distanceKm;
        finalDuration = withStops.durationSec;
      } catch {
        // keep base geometry
      }
    }

    return NextResponse.json({
      ...plan,
      totalDistanceKm: Math.round(finalDistance * 10) / 10,
      durationSec: Math.round(finalDuration),
      coords: finalCoords,
      origin: body.origin,
      destination: body.destination,
      startSoc: body.startSoc,
      endSoc: body.endSoc,
      chargeTargetSoc,
      preferredBrands,
      brandMode,
      usedBrands: uniqueStopBrands(plan.stops),
      strategy,
      socketFilter,
      waypoints,
      warnings: engine?.warnings ?? [],
      chargeTimeSec: engine?.chargeTimeSec ?? null,
      chargeCost: engine?.chargeCost ?? null,
      edited: !fill,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Rota planlanamadı" },
      { status: 502 },
    );
  }
}
