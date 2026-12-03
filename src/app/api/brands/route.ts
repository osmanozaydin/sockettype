import { NextRequest, NextResponse } from "next/server";
import { ensureBrandsSynced, syncChargingBrands } from "@/lib/brands";

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get("q")?.trim().toLocaleLowerCase("tr-TR");
    const refresh = request.nextUrl.searchParams.get("refresh") === "1";
    const brands = refresh ? await syncChargingBrands() : await ensureBrandsSynced();
    const filtered = q
      ? brands.filter((b) => b.name.toLocaleLowerCase("tr-TR").includes(q))
      : brands;

    return NextResponse.json({
      brands: filtered.map((b) => ({ id: b.id, name: b.name })),
      total: brands.length,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Markalar yüklenemedi" }, { status: 502 });
  }
}
