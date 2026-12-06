import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/** Engellediğim kullanıcılar */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const rows = await prisma.block.findMany({
    where: { blockerId: session.id },
    orderBy: { createdAt: "desc" },
    include: { blocked: { select: { id: true, name: true, username: true, avatarUrl: true } } },
  });
  return NextResponse.json({
    users: rows.map((r) => ({
      ...r.blocked,
      username: r.blocked.username ?? r.blocked.name,
      blockedAt: r.createdAt.toISOString(),
    })),
  });
}

const schema = z.object({ userId: z.string().min(1), block: z.boolean() });

/** Engelle / engeli kaldır. Engellenince iki yönlü takip de kalkar. */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { userId, block } = parsed.data;
  if (userId === session.id) {
    return NextResponse.json({ error: "Kendini engelleyemezsin" }, { status: 400 });
  }
  const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "Kullanıcı yok" }, { status: 404 });

  if (!block) {
    await prisma.block.deleteMany({ where: { blockerId: session.id, blockedId: userId } });
    return NextResponse.json({ blocked: false });
  }

  await prisma.$transaction([
    prisma.block.upsert({
      where: { blockerId_blockedId: { blockerId: session.id, blockedId: userId } },
      create: { blockerId: session.id, blockedId: userId },
      update: {},
    }),
    prisma.follow.deleteMany({
      where: {
        OR: [
          { followerId: session.id, followingId: userId },
          { followerId: userId, followingId: session.id },
        ],
      },
    }),
    prisma.followRequest.deleteMany({
      where: {
        OR: [
          { requesterId: session.id, targetId: userId },
          { requesterId: userId, targetId: session.id },
        ],
      },
    }),
    prisma.notification.deleteMany({
      where: {
        OR: [
          { userId: session.id, actorId: userId },
          { userId, actorId: session.id },
        ],
      },
    }),
  ]);
  return NextResponse.json({ blocked: true });
}
