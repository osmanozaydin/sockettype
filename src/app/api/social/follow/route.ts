import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { assertUserNotBanned } from "@/lib/moderation";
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
    const ban = await assertUserNotBanned(session.id);
    if (!ban.ok) {
      return NextResponse.json({ error: ban.error }, { status: 403 });
    }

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
      return NextResponse.json({ following: false });
    }

    await prisma.follow.create({
      data: { followerId: session.id, followingId: body.userId },
    });
    return NextResponse.json({ following: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Takip işlemi başarısız" }, { status: 500 });
  }
}
