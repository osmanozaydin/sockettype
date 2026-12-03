import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const plateRegex = /^([0-9]{2})\s*[A-ZÇĞİÖŞÜ]{1,3}\s*[0-9]{2,4}$/i;

const updateSchema = z.object({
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

export async function PATCH(request: NextRequest, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = updateSchema.parse(await request.json());
    const existing = await prisma.userVehicle.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Araç bulunamadı" }, { status: 404 });
    }

    const vehicle = await prisma.userVehicle.update({
      where: { id },
      data: {
        plate: body.plate === undefined ? existing.plate : body.plate,
        nickname: body.nickname === undefined ? existing.nickname : body.nickname,
      },
    });

    return NextResponse.json({ vehicle });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.issues[0]?.message ?? "Geçersiz istek" },
        { status: 400 },
      );
    }
    console.error(error);
    return NextResponse.json({ error: "Araç güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.userVehicle.findFirst({
    where: { id, userId: user.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Araç bulunamadı" }, { status: 404 });
  }

  await prisma.userVehicle.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
