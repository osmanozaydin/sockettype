import { NextRequest, NextResponse } from "next/server";
import { filterStations, getStations } from "@/lib/epdk";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const force = searchParams.get("refresh") === "1";
    const { stations, source, fetchedAt } = await getStations(force);
    const filtered = filterStations(stations, {
      q: searchParams.get("q") ?? undefined,
      brand: searchParams.get("brand") ?? undefined,
      available: searchParams.get("available") ?? undefined,
      green: searchParams.get("green") ?? undefined,
    });

    const brands = Array.from(
      new Set(stations.map((s) => s.brand).filter(Boolean)),
    ).sort((a, b) => a.localeCompare(b, "tr"));

    return NextResponse.json({
      count: filtered.length,
      total: stations.length,
      source,
      fetchedAt,
      brands,
      stations: filtered,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "İstasyonlar yüklenemedi" },
      { status: 502 },
    );
  }
}
