import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { prisma } from "@/lib/prisma";
import { canSeeUser } from "@/lib/privacy";

type Ctx = { params: Promise<{ username: string }> };

/** Takipçi / takip listesi: ?type=followers|following */
export async function GET(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  const { username } = await context.params;
  const key = decodeURIComponent(username);
  const type = request.nextUrl.searchParams.get("type") === "following" ? "following" : "followers";

  const user = await prisma.user.findFirst({
    where: { OR: [{ username: key }, { id: key }], bannedAt: null },
    select: { id: true },
  });
  if (!user) return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });

  const hidden = await hiddenUserIds(session?.id);
  if (hidden.includes(user.id)) {
    return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
  }
  if (!(await canSeeUser(session?.id, user.id))) {
    return NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 });
  }

  const rows = await prisma.follow.findMany({
    where:
      type === "followers"
        ? { followingId: user.id, follower: { bannedAt: null }, followerId: { notIn: hidden } }
        : { followerId: user.id, following: { bannedAt: null }, followingId: { notIn: hidden } },
    orderBy: { createdAt: "desc" },
    take: 500,
    include: {
      follower: { select: { id: true, name: true, username: true, avatarUrl: true, bio: true } },
      following: { select: { id: true, name: true, username: true, avatarUrl: true, bio: true } },
    },
  });
  const people = rows.map((r) => (type === "followers" ? r.follower : r.following));

  const mine = session
    ? new Set(
        (
          await prisma.follow.findMany({
            where: { followerId: session.id, followingId: { in: people.map((p) => p.id) } },
            select: { followingId: true },
          })
        ).map((f) => f.followingId),
      )
    : new Set<string>();

  const pending = session
    ? new Set(
        (
          await prisma.followRequest.findMany({
            where: { requesterId: session.id, targetId: { in: people.map((p) => p.id) } },
            select: { targetId: true },
          })
        ).map((r) => r.targetId),
      )
    : new Set<string>();

  return NextResponse.json({
    type,
    users: people.map((p) => ({
      ...p,
      username: p.username ?? p.name,
      following: mine.has(p.id),
      requested: pending.has(p.id),
      isMe: session?.id === p.id,
    })),
  });
}
