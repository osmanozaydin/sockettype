import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const favorites = await prisma.favorite.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    stationIds: favorites.map((f) => f.stationId),
  });
}

const mutateSchema = z.object({
  stationId: z.number().int().positive(),
});

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const { stationId } = mutateSchema.parse(await request.json());
    await prisma.favorite.upsert({
      where: {
        userId_stationId: { userId: user.id, stationId },
      },
      create: { userId: user.id, stationId },
      update: {},
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Favori eklenemedi" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const { stationId } = mutateSchema.parse(await request.json());
    await prisma.favorite.deleteMany({
      where: { userId: user.id, stationId },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Favori silinemedi" }, { status: 500 });
  }
}
