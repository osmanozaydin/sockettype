import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ensureBrandsSynced } from "@/lib/brands";
import { prisma } from "@/lib/prisma";

const putSchema = z.object({
  brandIds: z.array(z.string().min(1)).max(200),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  await ensureBrandsSynced();
  const rows = await prisma.userFavoriteBrand.findMany({
    where: { userId: user.id },
    include: { brand: true },
    orderBy: { brand: { name: "asc" } },
  });

  return NextResponse.json({
    brands: rows.map((r) => ({ id: r.brand.id, name: r.brand.name })),
  });
}

export async function PUT(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = putSchema.parse(await request.json());
    const uniqueIds = Array.from(new Set(body.brandIds));

    await prisma.$transaction([
      prisma.userFavoriteBrand.deleteMany({ where: { userId: user.id } }),
      ...(uniqueIds.length
        ? [
            prisma.userFavoriteBrand.createMany({
              data: uniqueIds.map((brandId) => ({
                userId: user.id,
                brandId,
              })),
            }),
          ]
        : []),
    ]);

    const rows = await prisma.userFavoriteBrand.findMany({
      where: { userId: user.id },
      include: { brand: true },
      orderBy: { brand: { name: "asc" } },
    });

    return NextResponse.json({
      brands: rows.map((r) => ({ id: r.brand.id, name: r.brand.name })),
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
      { error: "Favori markalar kaydedilemedi" },
      { status: 500 },
    );
  }
}
