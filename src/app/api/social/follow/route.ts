import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { isBlockedBetween } from "@/lib/blocks";
import { declineRequest } from "@/lib/follow";
import { notify } from "@/lib/notify";
import { gate } from "@/lib/restrictions";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  userId: z.string().min(1),
});

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const body = schema.parse(await request.json());
    if (body.userId === session.id) {
      return NextResponse.json(
        { error: "Kendinizi takip edemezsiniz" },
        { status: 400 },
      );
    }

    const target = await prisma.user.findUnique({ where: { id: body.userId } });
    if (!target) {
      return NextResponse.json({ error: "Kullanıcı yok" }, { status: 404 });
    }

    const existing = await prisma.follow.findUnique({
      where: {
        followerId_followingId: {
          followerId: session.id,
          followingId: body.userId,
        },
      },
    });

    if (existing) {
      await prisma.follow.delete({ where: { id: existing.id } });
      return NextResponse.json({ following: false, requested: false });
    }

    // Bekleyen istek varsa düğme "isteği geri çek" gibi çalışır
    const pending = await prisma.followRequest.findUnique({
      where: { requesterId_targetId: { requesterId: session.id, targetId: body.userId } },
    });
    if (pending) {
      await declineRequest(body.userId, session.id);
      return NextResponse.json({ following: false, requested: false });
    }

    // Takipten çıkmak her zaman serbest; takip etmek kısıt ve engellemeye tabi
    const g = await gate(session.id, "follow");
    if (!g.ok) {
      return NextResponse.json({ error: g.error }, { status: g.status });
    }
    if (await isBlockedBetween(session.id, body.userId)) {
      return NextResponse.json({ error: "Bu kullanıcıyı takip edemezsin" }, { status: 403 });
    }
    if (target.isPrivate) {
      await prisma.followRequest.create({
        data: { requesterId: session.id, targetId: body.userId },
      });
      await notify({ userId: body.userId, actorId: session.id, type: "follow_request" });
      return NextResponse.json({ following: false, requested: true });
    }
    await prisma.follow.create({
      data: { followerId: session.id, followingId: body.userId },
    });
    await notify({ userId: body.userId, actorId: session.id, type: "follow" });
    return NextResponse.json({ following: true, requested: false });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Takip işlemi başarısız" }, { status: 500 });
  }
}
