import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { followState } from "@/lib/follow";
import { prisma } from "@/lib/prisma";
import { postInclude, publicUserSelect, serializePost } from "@/lib/social";

type Ctx = { params: Promise<{ username: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  const { username } = await context.params;
  const key = decodeURIComponent(username);

  const user =
    (await prisma.user.findFirst({
      where: { username: key },
      select: {
        ...publicUserSelect(),
        createdAt: true,
        bannedAt: true,
        isPrivate: true,
        _count: {
          select: {
            posts: true,
            followers: true,
            following: true,
          },
        },
      },
    })) ??
    (await prisma.user.findFirst({
      where: { id: key },
      select: {
        ...publicUserSelect(),
        createdAt: true,
        bannedAt: true,
        isPrivate: true,
        _count: {
          select: {
            posts: true,
            followers: true,
            following: true,
          },
        },
      },
    }));

  if (!user || (user.bannedAt && session?.id !== user.id)) {
    return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
  }

  // Engelleme: beni engelleyen profili göremem; engellediğim profili kısıtlı görürüm
  let blockedByMe = false;
  if (session && session.id !== user.id) {
    const rows = await prisma.block.findMany({
      where: {
        OR: [
          { blockerId: session.id, blockedId: user.id },
          { blockerId: user.id, blockedId: session.id },
        ],
      },
      select: { blockerId: true },
    });
    if (rows.some((r) => r.blockerId === user.id)) {
      return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
    }
    blockedByMe = rows.length > 0;
  }

  const { following, requested } = await followState(session?.id, user.id);
  // Gizli hesap: yalnızca kendisi ve onaylı takipçileri içeriği görür
  const locked = user.isPrivate && session?.id !== user.id && !following;

  const posts = blockedByMe || locked
    ? []
    : await prisma.post.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 40,
        include: postInclude(session?.id),
      });

  return NextResponse.json({
    profile: {
      id: user.id,
      name: user.name,
      username: user.username ?? user.name,
      bio: user.bio,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt.toISOString(),
      postsCount: user._count.posts,
      followersCount: user._count.followers,
      followingCount: user._count.following,
      isMe: session?.id === user.id,
      following,
      requested,
      blockedByMe,
      isPrivate: user.isPrivate,
      locked,
    },
    posts: posts.map((p) => serializePost(p, session?.id)),
  });
}
