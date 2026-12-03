import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { findCatalogItem } from "@/lib/vehicle-catalog";
import { prisma } from "@/lib/prisma";

const plateRegex = /^([0-9]{2})\s*[A-ZÇĞİÖŞÜ]{1,3}\s*[0-9]{2,4}$/i;

const createSchema = z.object({
  catalogId: z.string().min(1),
  plate: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v ? v.toLocaleUpperCase("tr-TR").replace(/\s+/g, " ") : null))
    .refine((v) => !v || plateRegex.test(v), {
      message: "Geçersiz plaka formatı",
    }),
  nickname: z
    .string()
    .trim()
    .max(40)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const vehicles = await prisma.userVehicle.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ vehicles });
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = createSchema.parse(await request.json());
    const catalog = findCatalogItem(body.catalogId);
    if (!catalog) {
      return NextResponse.json({ error: "Araç kataloğunda bulunamadı" }, { status: 400 });
    }

    const vehicle = await prisma.userVehicle.create({
      data: {
        userId: user.id,
        catalogId: catalog.id,
        brand: catalog.brand,
        model: catalog.model,
        variant: catalog.variant,
        wltpKm: catalog.wltpKm,
        plate: body.plate,
        nickname: body.nickname,
      },
    });

    return NextResponse.json({ vehicle }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Araç eklenemedi" }, { status: 500 });
  }
}
