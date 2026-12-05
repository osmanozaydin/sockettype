import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

/** Kendi hikayeni sil. */
export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const { id } = await context.params;
  const story = await prisma.story.findUnique({ where: { id }, select: { userId: true } });
  if (!story) return NextResponse.json({ error: "Hikaye yok" }, { status: 404 });
  if (story.userId !== session.id) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }
  await prisma.story.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
