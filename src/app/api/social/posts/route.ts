import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { assertUserNotBanned, moderateSocialContent } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import {
  ensureDefaultTopics,
  publicUserSelect,
  serializePost,
  syncPostHashtags,
} from "@/lib/social";

const createSchema = z.object({
  text: z.string().trim().max(2200).default(""),
  imageUrl: z.string().trim().max(2000).optional().or(z.literal("")),
  topicIds: z.array(z.string()).max(5).optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  const mode = request.nextUrl.searchParams.get("mode") ?? "feed";
  const hashtag = request.nextUrl.searchParams.get("hashtag");
  const topic = request.nextUrl.searchParams.get("topic");
  const userId = request.nextUrl.searchParams.get("userId");
  const limit = Math.min(
    Number(request.nextUrl.searchParams.get("limit") ?? "30") || 30,
    50,
  );

  const notBanned = { user: { bannedAt: null } };
  let where: Record<string, unknown> = { ...notBanned };

  if (hashtag) {
    where = {
      ...notBanned,
      hashtags: {
        some: { hashtag: { tag: hashtag.toLocaleLowerCase("tr-TR") } },
      },
    };
  } else if (topic) {
    where = {
      ...notBanned,
      topics: { some: { topic: { slug: topic } } },
    };
  } else if (userId) {
    where = { ...notBanned, userId };
  } else if (mode === "following" && session) {
    const follows = await prisma.follow.findMany({
      where: { followerId: session.id },
      select: { followingId: true },
    });
    const ids = follows.map((f) => f.followingId);
    where = { ...notBanned, userId: { in: [...ids, session.id] } };
  }

  const posts = await prisma.post.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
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
    posts: posts.map((p) => serializePost(p, session?.id)),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const ban = await assertUserNotBanned(session.id);
    if (!ban.ok) {
      return NextResponse.json({ error: ban.error }, { status: 403 });
    }

    await ensureDefaultTopics();
    const body = createSchema.parse(await request.json());
    if (!body.text && !body.imageUrl) {
      return NextResponse.json(
        { error: "Metin ya da görsel ekleyin" },
        { status: 400 },
      );
    }
    const moderation = await moderateSocialContent({
      text: body.text,
      kind: body.text ? "post" : "story",
      userId: session.id,
    });
    if (!moderation.allowed) {
      return NextResponse.json(
        { error: moderation.reason ?? "İçerik reddedildi", moderated: true },
        { status: 422 },
      );
    }

    const post = await prisma.post.create({
      data: {
        userId: session.id,
        text: body.text,
        imageUrl: body.imageUrl || null,
        topics: body.topicIds?.length
          ? {
              create: body.topicIds.map((topicId) => ({ topicId })),
            }
          : undefined,
      },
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

    await syncPostHashtags(post.id, body.text);

    const refreshed = await prisma.post.findUniqueOrThrow({
      where: { id: post.id },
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

    return NextResponse.json(
      { post: serializePost(refreshed, session.id) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz gönderi" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gönderi oluşturulamadı" }, { status: 500 });
  }
}
