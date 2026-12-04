import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { assertUserNotBanned } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const ban = await assertUserNotBanned(session.id);
  if (!ban.ok) {
    return NextResponse.json({ error: ban.error }, { status: 403 });
  }

  const { id: postId } = await context.params;
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) {
    return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
  }

  const existing = await prisma.like.findUnique({
    where: { userId_postId: { userId: session.id, postId } },
  });

  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
    const likeCount = await prisma.like.count({ where: { postId } });
    return NextResponse.json({ liked: false, likeCount });
  }

  await prisma.like.create({ data: { userId: session.id, postId } });
  const likeCount = await prisma.like.count({ where: { postId } });
  return NextResponse.json({ liked: true, likeCount });
}
