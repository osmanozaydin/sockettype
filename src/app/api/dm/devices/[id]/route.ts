import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

/** Cihazı iptal et: artık ona mesaj şifrelenmez, zarfları silinir. */
export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const d = await prisma.dmDevice.findUnique({ where: { id } });
  if (!d || d.userId !== session.id) return NextResponse.json({ error: "Cihaz yok" }, { status: 404 });
  await prisma.$transaction([
    prisma.dmEnvelope.deleteMany({ where: { deviceId: id } }),
    prisma.dmDevice.update({ where: { id }, data: { revokedAt: new Date() } }),
  ]);
  return NextResponse.json({ ok: true });
}
