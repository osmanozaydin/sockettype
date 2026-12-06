import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import { notify } from "@/lib/notify";
import { gate } from "@/lib/restrictions";
import { prisma } from "@/lib/prisma";
import { canSeeUser } from "@/lib/privacy";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const g = await gate(session.id, "like");
  if (!g.ok) {
    return NextResponse.json({ error: g.error }, { status: g.status });
  }

  const { id: postId } = await context.params;
  const post = await prisma.post.findUnique({ where: { id: postId } });
  if (!post) {
    return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
  }
  if (await isBlockedBetween(session.id, post.userId)) {
    return NextResponse.json({ error: "Bu gönderiyle etkileşemezsin" }, { status: 403 });
  }
  if (!(await canSeeUser(session.id, post.userId))) return NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 });

  const existing = await prisma.like.findUnique({
    where: { userId_postId: { userId: session.id, postId } },
  });

  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
    const likeCount = await prisma.like.count({ where: { postId } });
    return NextResponse.json({ liked: false, likeCount });
  }

  await prisma.like.create({ data: { userId: session.id, postId } });
  await notify({ userId: post.userId, actorId: session.id, type: "like", postId });
  const likeCount = await prisma.like.count({ where: { postId } });
  return NextResponse.json({ liked: true, likeCount });
}
