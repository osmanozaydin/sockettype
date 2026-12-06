import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  defaultEndSoc: z.number().int().min(5).max(80).optional(),
  chargeTargetSoc: z.number().int().min(40).max(100).optional(),
  routeStrategy: z.enum(["auto", "fastest", "cheapest", "comfort"]).optional(),
  socketFilter: z.enum(["any", "dc", "ac"]).optional(),
});

async function getOrCreateSettings(userId: string) {
  return prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const settings = await getOrCreateSettings(user.id);
  return NextResponse.json({ settings });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = patchSchema.parse(await request.json());
    const settings = await prisma.userSettings.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        defaultEndSoc: body.defaultEndSoc ?? 20,
        chargeTargetSoc: body.chargeTargetSoc ?? 80,
        routeStrategy: body.routeStrategy ?? "auto",
        socketFilter: body.socketFilter ?? "any",
      },
      update: {
        ...(body.defaultEndSoc != null
          ? { defaultEndSoc: body.defaultEndSoc }
          : {}),
        ...(body.chargeTargetSoc != null
          ? { chargeTargetSoc: body.chargeTargetSoc }
          : {}),
        ...(body.routeStrategy ? { routeStrategy: body.routeStrategy } : {}),
        ...(body.socketFilter ? { socketFilter: body.socketFilter } : {}),
      },
    });
    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Ayarlar kaydedilemedi" }, { status: 500 });
  }
}
