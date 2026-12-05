import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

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
