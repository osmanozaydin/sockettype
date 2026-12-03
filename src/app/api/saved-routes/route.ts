import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  originLabel: z.string().trim().min(1),
  originLat: z.number(),
  originLng: z.number(),
  destinationLabel: z.string().trim().min(1),
  destinationLat: z.number(),
  destinationLng: z.number(),
  plan: z.any(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const routes = await prisma.savedRoute.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    routes: routes.map((r) => ({
      id: r.id,
      title: r.title,
      originLabel: r.originLabel,
      originLat: r.originLat,
      originLng: r.originLng,
      destinationLabel: r.destinationLabel,
      destinationLat: r.destinationLat,
      destinationLng: r.destinationLng,
      plan: JSON.parse(r.planJson),
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    })),
  });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = createSchema.parse(await request.json());
    const created = await prisma.savedRoute.create({
      data: {
        userId: user.id,
        title: body.title,
        originLabel: body.originLabel,
        originLat: body.originLat,
        originLng: body.originLng,
        destinationLabel: body.destinationLabel,
        destinationLat: body.destinationLat,
        destinationLng: body.destinationLng,
        planJson: JSON.stringify(body.plan),
      },
    });

    return NextResponse.json(
      {
        route: {
          id: created.id,
          title: created.title,
          originLabel: created.originLabel,
          destinationLabel: created.destinationLabel,
          createdAt: created.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Rota kaydedilemedi" }, { status: 500 });
  }
}
