import { NextRequest, NextResponse } from "next/server";
import {
  getCatalogBrands,
  getCatalogModels,
  getCatalogVariants,
  VEHICLE_CATALOG,
} from "@/lib/vehicle-catalog";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const brand = searchParams.get("brand") ?? undefined;
  const model = searchParams.get("model") ?? undefined;

  if (brand && model) {
    return NextResponse.json({
      variants: getCatalogVariants(brand, model),
    });
  }

  if (brand) {
    return NextResponse.json({
      models: getCatalogModels(brand),
    });
  }

  return NextResponse.json({
    brands: getCatalogBrands(),
    count: VEHICLE_CATALOG.length,
  });
}
