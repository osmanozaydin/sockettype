import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDefaultTopics } from "@/lib/social";

export async function GET() {
  await ensureDefaultTopics();
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [hashtags, topics, trendingPosts] = await Promise.all([
    prisma.hashtag.findMany({
      take: 30,
      include: {
        _count: { select: { posts: true } },
        posts: {
          where: { post: { createdAt: { gte: since } } },
          select: { postId: true },
        },
      },
    }),
    prisma.topic.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { posts: true } } },
    }),
    prisma.post.findMany({
      where: { createdAt: { gte: since }, user: { isPrivate: false, bannedAt: null } },
      orderBy: [{ likes: { _count: "desc" } }, { createdAt: "desc" }],
      take: 12,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            avatarUrl: true,
          },
        },
        _count: { select: { likes: true, comments: true } },
      },
    }),
  ]);

  return NextResponse.json({
    hashtags: hashtags
      .map((h) => ({
        tag: h.tag,
        count: h.posts.length || h._count.posts,
      }))
      .filter((h) => h.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 15),
    topics: topics.map((t) => ({
      id: t.id,
      name: t.name,
      slug: t.slug,
      description: t.description,
      coverImage: t.coverImage,
      postCount: t._count.posts,
    })),
    trending: trendingPosts.map((p) => ({
      id: p.id,
      text: p.text,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt.toISOString(),
      likeCount: p._count.likes,
      commentCount: p._count.comments,
      user: {
        ...p.user,
        username: p.user.username ?? p.user.name,
      },
    })),
  });
}
