import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

/** Yorumu sil: yorumun sahibi, gönderinin sahibi ya da admin. */
export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const { id } = await context.params;
  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, userId: true, postId: true, post: { select: { userId: true } } },
  });
  if (!comment) {
    return NextResponse.json({ error: "Yorum yok" }, { status: 404 });
  }

  const allowed =
    comment.userId === session.id ||
    comment.post.userId === session.id ||
    Boolean(await requireAdmin());
  if (!allowed) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  await prisma.comment.delete({ where: { id } });
  const commentCount = await prisma.comment.count({
    where: { postId: comment.postId },
  });
  return NextResponse.json({ ok: true, commentCount });
}
