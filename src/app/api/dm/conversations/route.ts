import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds, isBlockedBetween } from "@/lib/blocks";
import { pairKey } from "@/lib/dm";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";

const userSel = { id: true, name: true, username: true, avatarUrl: true } as const;

/** Sohbet listesi (içerik yok; mesajlar uçtan uca şifreli). */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const hidden = await hiddenUserIds(session.id);

  const rows = await prisma.conversationMember.findMany({
    where: { userId: session.id },
    include: {
      conversation: {
        include: {
          members: { include: { user: { select: userSel } } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, select: { senderId: true, createdAt: true } },
        },
      },
    },
    orderBy: { conversation: { lastMessageAt: "desc" } },
    take: 100,
  });

  const conversations = await Promise.all(
    rows.map(async (r) => {
      const other = r.conversation.members.find((m) => m.userId !== session.id)?.user;
      if (!other || hidden.includes(other.id)) return null;
      const unread = await prisma.dmMessage.count({
        where: {
          conversationId: r.conversationId,
          senderId: { not: session.id },
          ...(r.lastReadAt ? { createdAt: { gt: r.lastReadAt } } : {}),
        },
      });
      const last = r.conversation.messages[0];
      return {
        id: r.conversationId,
        user: { ...other, username: other.username ?? other.name },
        lastMessageAt: r.conversation.lastMessageAt.toISOString(),
        lastFromMe: last ? last.senderId === session.id : false,
        hasMessages: Boolean(last),
        unread,
      };
    }),
  );

  const list = conversations.filter(Boolean);
  return NextResponse.json({
    conversations: list,
    unread: list.reduce((n, c) => n + (c?.unread ?? 0), 0),
  });
}

/** { userId } ile 1:1 sohbet aç (varsa mevcut olanı döner). */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = z.object({ userId: z.string().min(1) }).safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { userId } = parsed.data;
  if (userId === session.id) return NextResponse.json({ error: "Kendine mesaj atamazsın" }, { status: 400 });

  const g = await gate(session.id, "dm");
  if (!g.ok) return NextResponse.json({ error: g.error }, { status: g.status });
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, bannedAt: true } });
  if (!target || target.bannedAt) return NextResponse.json({ error: "Kullanıcı yok" }, { status: 404 });
  if (await isBlockedBetween(session.id, userId)) {
    return NextResponse.json({ error: "Bu kullanıcıya mesaj gönderemezsin" }, { status: 403 });
  }

  const key = pairKey(session.id, userId);
  const conv =
    (await prisma.conversation.findUnique({ where: { pairKey: key } })) ??
    (await prisma.conversation.create({
      data: {
        pairKey: key,
        members: { create: [{ userId: session.id }, { userId }] },
      },
    }));
  return NextResponse.json({ id: conv.id });
}
