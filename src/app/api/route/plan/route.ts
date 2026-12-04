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
});

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    const sessionUser = await getSessionUser();
    let dbFavoriteBrands: string[] = [];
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

    const base = await fetchOsrmRoute([body.origin, body.destination]);
    const { stations: allStations } = await getStations();

    const preferredStations = filterStationsByBrands(
      allStations,
      preferredBrands,
    );
    const restrictToPreferred =
      routeUsesFavoriteBrands &&
      preferredBrands.length > 0 &&
      !allowOtherBrands;

    if (restrictToPreferred) {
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

    const plan = useLlm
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

    if (plan.ok && plan.stops.length > 0) {
      try {
        const via = [
          body.origin,
          ...plan.stops.map((s) => ({ lat: s.lat, lng: s.lng })),
          body.destination,
        ];
        const withStops = await fetchOsrmRoute(via);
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
