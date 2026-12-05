import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { moderateSocialContent } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  text: z.string().trim().min(1).max(600),
  imageUrl: z
    .string()
    .trim()
    .regex(/^\/uploads\/social\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/)
    .optional()
    .or(z.literal("")),
  rating: z.number().int().min(1).max(5).optional(),
});

/** İstasyon yorumu (opsiyonel fotoğraf ve 1-5 puan). */
export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const stationId = Number(id);
  if (!Number.isFinite(stationId)) {
    return NextResponse.json({ error: "Geçersiz istasyon" }, { status: 400 });
  }
  const g = await gate(session.id, "comment");
  if (!g.ok) return NextResponse.json({ error: g.error }, { status: g.status });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz yorum" }, { status: 400 });

  const m = await moderateSocialContent({ text: parsed.data.text, kind: "comment", userId: session.id });
  if (!m.allowed) return NextResponse.json({ error: m.reason ?? "Yorum reddedildi" }, { status: 422 });

  const c = await prisma.stationComment.create({
    data: {
      stationId,
      userId: session.id,
      text: parsed.data.text,
      imageUrl: parsed.data.imageUrl || null,
      rating: parsed.data.rating ?? null,
    },
    include: { user: { select: { id: true, name: true, username: true, avatarUrl: true } } },
  });
  return NextResponse.json(
    {
      comment: {
        id: c.id,
        text: c.text,
        imageUrl: c.imageUrl,
        rating: c.rating,
        createdAt: c.createdAt.toISOString(),
        user: { ...c.user, username: c.user.username ?? c.user.name },
        mine: true,
      },
    },
    { status: 201 },
  );
}
