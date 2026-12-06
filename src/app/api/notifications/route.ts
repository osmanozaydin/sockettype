import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Bildirimler: ?count=1 yalnızca okunmamış sayısı; ?before=ISO sayfalama */
export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const sp = request.nextUrl.searchParams;
  const unread = await prisma.notification.count({ where: { userId: session.id, readAt: null } });
  if (sp.get("count") === "1") return NextResponse.json({ unread });

  const before = sp.get("before");
  const rows = await prisma.notification.findMany({
    where: {
      userId: session.id,
      ...(before ? { createdAt: { lt: new Date(before) } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      actor: { select: { id: true, name: true, username: true, avatarUrl: true } },
      post: { select: { id: true, text: true, imageUrl: true } },
    },
  });

  // Takip bildirimlerinde "geri takip et" düğmesi için
  const actorIds = [...new Set(rows.filter((r) => (r.type === "follow" || r.type === "follow_accept") && r.actorId).map((r) => r.actorId!))];
  const followingBack = new Set(
    actorIds.length
      ? (
          await prisma.follow.findMany({
            where: { followerId: session.id, followingId: { in: actorIds } },
            select: { followingId: true },
          })
        ).map((f) => f.followingId)
      : [],
  );

  // Takip isteği bildirimlerinde onayla/reddet düğmeleri için
  const requesterIds = [...new Set(rows.filter((r) => r.type === "follow_request" && r.actorId).map((r) => r.actorId!))];
  const pendingFrom = new Set(
    requesterIds.length
      ? (
          await prisma.followRequest.findMany({
            where: { targetId: session.id, requesterId: { in: requesterIds } },
            select: { requesterId: true },
          })
        ).map((r) => r.requesterId)
      : [],
  );

  return NextResponse.json({
    unread,
    notifications: rows.map((n) => ({
      id: n.id,
      type: n.type,
      text: n.text,
      read: Boolean(n.readAt),
      createdAt: n.createdAt.toISOString(),
      actor: n.actor
        ? { ...n.actor, username: n.actor.username ?? n.actor.name }
        : null,
      post: n.post
        ? { id: n.post.id, text: n.post.text.slice(0, 120), imageUrl: n.post.imageUrl }
        : null,
      commentId: n.commentId,
      followingBack: n.actorId ? followingBack.has(n.actorId) : false,
      requestPending: n.type === "follow_request" && n.actorId ? pendingFrom.has(n.actorId) : false,
    })),
  });
}

/** Okundu işaretle: { ids?: string[] } — ids yoksa hepsi */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = z
    .object({ ids: z.array(z.string()).max(200).optional() })
    .safeParse(await request.json().catch(() => ({})));
  const ids = parsed.success ? parsed.data.ids : undefined;
  await prisma.notification.updateMany({
    where: { userId: session.id, readAt: null, ...(ids?.length ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
  return NextResponse.json({ ok: true, unread: 0 });
}
