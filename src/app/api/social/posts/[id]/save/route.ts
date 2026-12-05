import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

/** Gönderiyi kaydet / kayıttan çıkar (yalnızca sahibi görür). */
export async function POST(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const { id: postId } = await context.params;
  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) {
    return NextResponse.json({ error: "Gönderi yok" }, { status: 404 });
  }
  const key = { userId_postId: { userId: session.id, postId } };
  const existing = await prisma.savedPost.findUnique({ where: key });
  if (existing) {
    await prisma.savedPost.delete({ where: key });
    return NextResponse.json({ saved: false });
  }
  await prisma.savedPost.create({ data: { userId: session.id, postId } });
  return NextResponse.json({ saved: true });
}
