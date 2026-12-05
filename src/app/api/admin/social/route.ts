import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { activeRestrictions } from "@/lib/restrictions";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const tab = request.nextUrl.searchParams.get("tab") ?? "posts";

  if (tab === "users") {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        role: true,
        bannedAt: true,
        banReason: true,
        bannedUntil: true,
        postBanUntil: true,
        commentBanUntil: true,
        followBanUntil: true,
        dmBanUntil: true,
        createdAt: true,
        _count: {
          select: { posts: true, stories: true, followers: true },
        },
      },
    });
    return NextResponse.json({
      users: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        username: u.username,
        role: u.role,
        banReason: u.banReason,
        bannedAt: u.bannedAt?.toISOString() ?? null,
        createdAt: u.createdAt.toISOString(),
        restrictions: activeRestrictions(u),
        _count: u._count,
      })),
    });
  }

  if (tab === "stories") {
    const stories = await prisma.story.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        user: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            bannedAt: true,
          },
        },
      },
    });
    return NextResponse.json({
      stories: stories.map((s) => ({
        id: s.id,
        text: s.text,
        imageUrl: s.imageUrl,
        createdAt: s.createdAt.toISOString(),
        expiresAt: s.expiresAt.toISOString(),
        user: {
          ...s.user,
          username: s.user.username ?? s.user.name,
          bannedAt: s.user.bannedAt?.toISOString() ?? null,
        },
      })),
    });
  }

  const posts = await prisma.post.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      user: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          bannedAt: true,
        },
      },
      _count: { select: { likes: true, comments: true } },
    },
  });

  return NextResponse.json({
    posts: posts.map((p) => ({
      id: p.id,
      text: p.text,
      imageUrl: p.imageUrl,
      createdAt: p.createdAt.toISOString(),
      likeCount: p._count.likes,
      commentCount: p._count.comments,
      user: {
        ...p.user,
        username: p.user.username ?? p.user.name,
        bannedAt: p.user.bannedAt?.toISOString() ?? null,
      },
    })),
  });
}

const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("delete_post"),
    postId: z.string().min(1),
  }),
  z.object({
    action: z.literal("delete_story"),
    storyId: z.string().min(1),
  }),
  z.object({
    action: z.literal("ban_user"),
    userId: z.string().min(1),
    reason: z.string().trim().max(300).optional(),
  }),
  z.object({
    action: z.literal("unban_user"),
    userId: z.string().min(1),
  }),
  z.object({
    action: z.literal("delete_user_content"),
    userId: z.string().min(1),
  }),
]);

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  try {
    const body = actionSchema.parse(await request.json());

    if (body.action === "delete_post") {
      await prisma.post.delete({ where: { id: body.postId } });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_story") {
      await prisma.story.delete({ where: { id: body.storyId } });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "ban_user") {
      if (body.userId === admin.id) {
        return NextResponse.json(
          { error: "Kendinizi banlayamazsınız" },
          { status: 400 },
        );
      }
      const target = await prisma.user.findUnique({
        where: { id: body.userId },
        select: { role: true },
      });
      if (!target) {
        return NextResponse.json({ error: "Kullanıcı yok" }, { status: 404 });
      }
      if (target.role === "ADMIN") {
        return NextResponse.json(
          { error: "Admin kullanıcı banlanamaz" },
          { status: 400 },
        );
      }
      await prisma.user.update({
        where: { id: body.userId },
        data: {
          bannedAt: new Date(),
          banReason:
            body.reason?.trim() ||
            "Topluluk kuralları ihlali nedeniyle hesap kısıtlandı",
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "unban_user") {
      await prisma.user.update({
        where: { id: body.userId },
        data: { bannedAt: null, bannedUntil: null, banReason: null },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "delete_user_content") {
      await prisma.$transaction([
        prisma.post.deleteMany({ where: { userId: body.userId } }),
        prisma.story.deleteMany({ where: { userId: body.userId } }),
        prisma.comment.deleteMany({ where: { userId: body.userId } }),
        prisma.like.deleteMany({ where: { userId: body.userId } }),
      ]);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Bilinmeyen işlem" }, { status: 400 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "İşlem başarısız" }, { status: 500 });
  }
}
