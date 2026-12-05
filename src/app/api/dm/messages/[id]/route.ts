import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

/** Gönderen kendi mesajını herkes için siler (tüm şifreli zarflar silinir). */
export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const m = await prisma.dmMessage.findUnique({ where: { id }, select: { senderId: true } });
  if (!m || m.senderId !== session.id) {
    return NextResponse.json({ error: "Mesaj bulunamadı" }, { status: 404 });
  }
  await prisma.dmMessage.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
