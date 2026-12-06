import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import { prisma } from "@/lib/prisma";
import { canSeeUser } from "@/lib/privacy";
import { postInclude, serializePost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };

/** Tek gönderi (paylaşım bağlantısı ve bildirimlerden açılış için). */
export async function GET(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  const { id } = await context.params;
  const post = await prisma.post.findUnique({
    where: { id },
    include: { ...postInclude(session?.id), user: { select: { id: true, name: true, username: true, bio: true, avatarUrl: true, bannedAt: true } } },
  });
  if (!post || post.user.bannedAt) {
    return NextResponse.json({ error: "Gönderi bulunamadı" }, { status: 404 });
  }
  if (session && (await isBlockedBetween(session.id, post.userId))) {
    return NextResponse.json({ error: "Gönderi bulunamadı" }, { status: 404 });
  }
  if (!(await canSeeUser(session?.id, post.userId))) return NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 });
  const user = { id: post.user.id, name: post.user.name, username: post.user.username, bio: post.user.bio, avatarUrl: post.user.avatarUrl };
  return NextResponse.json({ post: serializePost({ ...post, user }, session?.id) });
}

/** Kendi gönderini (ya da admin ise herhangi birini) sil. */
export async function DELETE(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  const { id } = await context.params;
  const post = await prisma.post.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });
  if (!post) {
    return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
  }

  if (post.userId !== session.id && !(await requireAdmin())) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  await prisma.post.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
