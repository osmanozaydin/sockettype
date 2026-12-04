import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { publicUserSelect, serializePost } from "@/lib/social";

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
        _count: {
          select: {
            posts: true,
            followers: true,
            following: true,
          },
        },
      },
    }));

  if (!user) {
    return NextResponse.json({ error: "Profil bulunamadı" }, { status: 404 });
  }

  let following = false;
  if (session && session.id !== user.id) {
    const rel = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: session.id,
          followingId: user.id,
        },
      },
    });
    following = Boolean(rel);
  }

  const posts = await prisma.post.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      user: { select: publicUserSelect() },
      likes: { select: { userId: true } },
      comments: { select: { id: true } },
      hashtags: { include: { hashtag: { select: { tag: true } } } },
      topics: {
        include: { topic: { select: { id: true, name: true, slug: true } } },
      },
      _count: { select: { likes: true, comments: true } },
    },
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
    },
    posts: posts.map((p) => serializePost(p, session?.id)),
  });
}
