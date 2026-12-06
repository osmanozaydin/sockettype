import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { authorVisibleTo } from "@/lib/privacy";
import { prisma } from "@/lib/prisma";
import { postInclude, publicUserSelect, serializePost } from "@/lib/social";

/**
 * ST Sosyal arama: /api/social/search?q=tesla&type=all|users|posts|tags
 * Kişiler (kullanıcı adı / ad), gönderiler (metin) ve etiketler döner.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const raw = (params.get("q") ?? "").trim().slice(0, 60);
  const type = params.get("type") ?? "all";
  if (raw.length < 1) {
    return NextResponse.json({ users: [], posts: [], hashtags: [] });
  }

  const session = await getSessionUser();
  const hidden = await hiddenUserIds(session?.id);
  const asTag = raw.startsWith("#");
  const asUser = raw.startsWith("@");
  const q = raw.replace(/^[@#]/, "");
  if (!q) return NextResponse.json({ users: [], posts: [], hashtags: [] });
  const qLower = q.toLocaleLowerCase("tr-TR");

  const wantUsers = (type === "all" && !asTag) || type === "users";
  const wantPosts = (type === "all" && !asUser) || type === "posts";
  const wantTags = (type === "all" && !asUser) || type === "tags";

  const [users, posts, hashtags] = await Promise.all([
    wantUsers
      ? prisma.user.findMany({
          where: {
            bannedAt: null,
            username: { not: null },
            ...(hidden.length ? { id: { notIn: hidden } } : {}),
            OR: [
              { username: { contains: q.toLowerCase() } },
              { name: { contains: q } },
              ...(qLower !== q ? [{ name: { contains: qLower } }] : []),
            ],
          },
          take: 20,
          select: {
            ...publicUserSelect(),
            _count: { select: { followers: true, posts: true } },
            followers: session
              ? { where: { followerId: session.id }, select: { followerId: true } }
              : false,
            followRequestsIn: session
              ? { where: { requesterId: session.id }, select: { requesterId: true } }
              : false,
          },
        })
      : [],
    wantPosts
      ? prisma.post.findMany({
          where: {
            user: { bannedAt: null, ...authorVisibleTo(session?.id) },
            ...(hidden.length ? { userId: { notIn: hidden } } : {}),
            OR: [
              { text: { contains: q } },
              ...(qLower !== q ? [{ text: { contains: qLower } }] : []),
              { hashtags: { some: { hashtag: { tag: { contains: qLower } } } } },
            ],
          },
          orderBy: { createdAt: "desc" },
          take: 30,
          include: postInclude(session?.id),
        })
      : [],
    wantTags
      ? prisma.hashtag.findMany({
          where: { tag: { contains: qLower } },
          take: 10,
          select: { tag: true, _count: { select: { posts: true } } },
        })
      : [],
  ]);

  // Tam eşleşen kullanıcı adı en üstte, sonra takipçi sayısı
  const ranked = [...users].sort((a, b) => {
    const ea = a.username === q.toLowerCase() ? 1 : 0;
    const eb = b.username === q.toLowerCase() ? 1 : 0;
    if (ea !== eb) return eb - ea;
    return b._count.followers - a._count.followers;
  });

  return NextResponse.json({
    users: ranked.map((u) => ({
      id: u.id,
      name: u.name,
      username: u.username ?? u.name,
      bio: u.bio,
      avatarUrl: u.avatarUrl,
      followersCount: u._count.followers,
      postsCount: u._count.posts,
      following: Array.isArray(u.followers) ? u.followers.length > 0 : false,
      requested: Array.isArray(u.followRequestsIn) ? u.followRequestsIn.length > 0 : false,
      isMe: session?.id === u.id,
    })),
    posts: posts.map((p) => serializePost(p, session?.id)),
    hashtags: hashtags
      .map((h) => ({ tag: h.tag, count: h._count.posts }))
      .filter((h) => h.count > 0)
      .sort((a, b) => b.count - a.count),
  });
}
