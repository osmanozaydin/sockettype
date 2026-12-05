import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ commentId: string }> };

export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { commentId } = await context.params;
  const c = await prisma.stationComment.findUnique({ where: { id: commentId }, select: { userId: true } });
  if (!c) return NextResponse.json({ error: "Yorum yok" }, { status: 404 });
  if (c.userId !== session.id && !(await requireAdmin())) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }
  await prisma.stationComment.delete({ where: { id: commentId } });
  return NextResponse.json({ ok: true });
}
