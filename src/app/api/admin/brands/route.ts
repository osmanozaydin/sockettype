import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { ensureBrandsSynced, syncChargingBrands } from "@/lib/brands";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  await ensureBrandsSynced();
  const brands = await prisma.chargingBrand.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { favorites: true } },
    },
  });

  return NextResponse.json({
    brands: brands.map((b) => ({
      id: b.id,
      name: b.name,
      favoriteCount: b._count.favorites,
      createdAt: b.createdAt,
    })),
  });
}

const postSchema = z.object({
  action: z.enum(["sync"]),
});

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  try {
    const body = postSchema.parse(await request.json());
    if (body.action === "sync") {
      const brands = await syncChargingBrands();
      return NextResponse.json({ ok: true, total: brands.length });
    }
    return NextResponse.json({ error: "Bilinmeyen işlem" }, { status: 400 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    return NextResponse.json({ error: "İşlem başarısız" }, { status: 500 });
  }
}
