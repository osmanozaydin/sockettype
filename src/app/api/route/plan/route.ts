import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStations } from "@/lib/epdk";
import { planChargingRoute } from "@/lib/route-planner";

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
});

async function fetchOsrmRoute(
  points: Array<{ lat: number; lng: number }>,
) {
  const path = points.map((p) => `${p.lng},${p.lat}`).join(";");
  const url = `https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson&steps=false`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`OSRM ${res.status}`);
  const data = await res.json();
  if (data.code !== "Ok" || !data.routes?.[0]) {
    throw new Error("Rota bulunamadı");
  }
  const route = data.routes[0];
  return {
    distanceKm: route.distance / 1000,
    durationSec: route.duration,
    coords: route.geometry.coordinates as [number, number][],
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = schema.parse(await request.json());
    if (body.endSoc > body.startSoc && body.startSoc < 50) {
      // allowed but unusual; no hard fail
    }

    const base = await fetchOsrmRoute([body.origin, body.destination]);
    const { stations } = await getStations();

    const plan = planChargingRoute({
      coords: base.coords,
      distanceKm: base.distanceKm,
      durationSec: base.durationSec,
      wltpKm: body.wltpKm,
      startSoc: body.startSoc,
      endSoc: body.endSoc,
      chargeTargetSoc: body.chargeTargetSoc ?? 80,
      stations,
    });

    // Waypoint'lerle daha gerçekçi rota (şarj durakları dahil)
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
      chargeTargetSoc: body.chargeTargetSoc ?? 80,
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
