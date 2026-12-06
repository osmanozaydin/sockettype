import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds, isBlockedBetween } from "@/lib/blocks";
import { moderateSocialContent } from "@/lib/moderation";
import { notify, notifyMentions } from "@/lib/notify";
import { gate } from "@/lib/restrictions";
import { prisma } from "@/lib/prisma";
import { canSeeUser } from "@/lib/privacy";
import { publicUserSelect } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  text: z.string().trim().min(1).max(500),
});

function serializeComment(
  c: {
    id: string;
    text: string;
    createdAt: Date;
    userId: string;
    user: {
      id: string;
      name: string;
      username: string | null;
      bio: string | null;
      avatarUrl: string | null;
    };
  },
  viewerId: string | null,
  postOwnerId: string,
) {
  return {
    id: c.id,
    text: c.text,
    createdAt: c.createdAt.toISOString(),
    user: {
      id: c.user.id,
      name: c.user.name,
      username: c.user.username ?? c.user.name,
      avatarUrl: c.user.avatarUrl,
    },
    canDelete: viewerId != null && (viewerId === c.userId || viewerId === postOwnerId),
  };
}

export async function GET(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  const { id: postId } = await context.params;
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { userId: true },
  });
  if (!post) {
    return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
  }
  if (!(await canSeeUser(session?.id, post.userId))) return NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 });

  const hidden = await hiddenUserIds(session?.id);
  const comments = await prisma.comment.findMany({
    where: { postId, user: { bannedAt: null }, userId: { notIn: hidden } },
    orderBy: { createdAt: "asc" },
    take: 200,
    include: { user: { select: publicUserSelect() } },
  });

  return NextResponse.json({
    comments: comments.map((c) =>
      serializeComment(c, session?.id ?? null, post.userId),
    ),
  });
}

export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const g = await gate(session.id, "comment");
    if (!g.ok) {
      return NextResponse.json({ error: g.error }, { status: g.status });
    }

    const { id: postId } = await context.params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { userId: true },
    });
    if (!post) {
      return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
    }
    if (await isBlockedBetween(session.id, post.userId)) {
      return NextResponse.json({ error: "Bu gönderiye yorum yapamazsın" }, { status: 403 });
    }
    if (!(await canSeeUser(session.id, post.userId))) return NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 });

    const body = schema.parse(await request.json());
    const moderation = await moderateSocialContent({
      text: body.text,
      kind: "comment",
      userId: session.id,
    });
    if (!moderation.allowed) {
      return NextResponse.json(
        { error: moderation.reason ?? "Yorum reddedildi", moderated: true },
        { status: 422 },
      );
    }

    const comment = await prisma.comment.create({
      data: { postId, userId: session.id, text: body.text },
      include: { user: { select: publicUserSelect() } },
    });
    const commentCount = await prisma.comment.count({ where: { postId } });
    await notify({
      userId: post.userId,
      actorId: session.id,
      type: "comment",
      postId,
      commentId: comment.id,
      text: body.text,
    });
    await notifyMentions({
      text: body.text,
      actorId: session.id,
      postId,
      commentId: comment.id,
      skip: [post.userId],
    });

    return NextResponse.json(
      {
        comment: serializeComment(comment, session.id, post.userId),
        commentCount,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz yorum" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Yorum gönderilemedi" }, { status: 500 });
  }
}
