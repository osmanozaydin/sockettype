import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { membership } from "@/lib/dm";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  if (!(await membership(id, session.id))) {
    return NextResponse.json({ error: "Sohbet bulunamadı" }, { status: 404 });
  }
  await prisma.conversationMember.update({
    where: { conversationId_userId: { conversationId: id, userId: session.id } },
    data: { lastReadAt: new Date() },
  });
  // Bu sohbetin mesaj bildirimleri de okunmuş sayılır
  const otherIds = (
    await prisma.conversationMember.findMany({
      where: { conversationId: id, userId: { not: session.id } },
      select: { userId: true },
    })
  ).map((m) => m.userId);
  await prisma.notification.updateMany({
    where: { userId: session.id, type: "dm", actorId: { in: otherIds }, readAt: null },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true });
}
