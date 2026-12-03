import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", "6");
  url.searchParams.set("countrycodes", "tr");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("q", q);

  try {
    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "SocketType/1.0 (route planner)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ error: "Arama başarısız" }, { status: 502 });
    }
    const data = (await res.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
      type?: string;
      class?: string;
    }>;

    return NextResponse.json({
      results: data.map((item) => ({
        label: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        type: item.type,
        className: item.class,
      })),
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Arama hatası" }, { status: 502 });
  }
}
