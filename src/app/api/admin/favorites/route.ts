import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const [stationFavorites, brandFavorites] = await Promise.all([
    prisma.favorite.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: { select: { id: true, email: true, name: true } },
      },
    }),
    prisma.userFavoriteBrand.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        user: { select: { id: true, email: true, name: true } },
        brand: { select: { id: true, name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    stationFavorites: stationFavorites.map((f) => ({
      id: f.id,
      stationId: f.stationId,
      createdAt: f.createdAt,
      user: f.user,
    })),
    brandFavorites: brandFavorites.map((f) => ({
      id: f.id,
      createdAt: f.createdAt,
      user: f.user,
      brand: f.brand,
    })),
  });
}
