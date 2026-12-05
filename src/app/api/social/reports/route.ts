import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate",
  "sexual",
  "violence",
  "misinformation",
  "impersonation",
  "other",
] as const;

const schema = z.object({
  targetType: z.enum(["post", "comment", "story", "user", "station_comment", "message"]),
  targetId: z.string().min(1).max(60),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).optional(),
  /** Yalnızca uçtan uca şifreli mesajlar için: şikayet edenin çözdüğü metin */
  messageText: z.string().max(4000).optional(),
});

/** İçeriğin sahibini ve şikayet anındaki kopyasını bulur. */
async function resolveTarget(type: string, id: string) {
  switch (type) {
    case "post": {
      const p = await prisma.post.findUnique({ where: { id }, select: { userId: true, text: true, imageUrl: true } });
      return p && { userId: p.userId, snapshot: { text: p.text, imageUrl: p.imageUrl } };
    }
    case "comment": {
      const c = await prisma.comment.findUnique({ where: { id }, select: { userId: true, text: true, postId: true } });
      return c && { userId: c.userId, snapshot: { text: c.text, postId: c.postId } };
    }
    case "story": {
      const s = await prisma.story.findUnique({ where: { id }, select: { userId: true, imageUrl: true, mediaType: true, overlays: true, text: true } });
      return s && { userId: s.userId, snapshot: s };
    }
    case "user": {
      const u = await prisma.user.findUnique({ where: { id }, select: { id: true, name: true, username: true, bio: true, avatarUrl: true } });
      return u && { userId: u.id, snapshot: u };
    }
    case "station_comment": {
      const c = await prisma.stationComment.findUnique({ where: { id }, select: { userId: true, text: true, imageUrl: true, stationId: true } });
      return c && { userId: c.userId, snapshot: c };
    }
    case "message": {
      const m = await prisma.dmMessage.findUnique({ where: { id }, select: { senderId: true, conversationId: true, createdAt: true } });
      return m && { userId: m.senderId, snapshot: { conversationId: m.conversationId, createdAt: m.createdAt } };
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Geçersiz şikayet" }, { status: 400 });
  }
  const body = parsed.data;

  const target = await resolveTarget(body.targetType, body.targetId);
  if (!target) return NextResponse.json({ error: "İçerik bulunamadı" }, { status: 404 });
  if (target.userId === session.id) {
    return NextResponse.json({ error: "Kendi içeriğini şikayet edemezsin" }, { status: 400 });
  }

  if (body.targetType === "message") {
    // Mesajı yalnızca sohbetin üyesi şikayet edebilir
    const snap = target.snapshot as { conversationId: string };
    const member = await prisma.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: snap.conversationId, userId: session.id } },
    });
    if (!member) return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  // Aynı içerik için açık şikayet varsa tekrar kayıt açma
  const dup = await prisma.report.findFirst({
    where: {
      reporterId: session.id,
      targetType: body.targetType,
      targetId: body.targetId,
      status: "open",
    },
    select: { id: true },
  });
  if (dup) return NextResponse.json({ ok: true, duplicate: true });

  const recent = await prisma.report.count({
    where: { reporterId: session.id, createdAt: { gt: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= 20) {
    return NextResponse.json({ error: "Çok fazla şikayet gönderdin, biraz sonra dene." }, { status: 429 });
  }

  const snapshot = {
    ...(target.snapshot as object),
    ...(body.messageText ? { decryptedByReporter: body.messageText } : {}),
  };

  await prisma.report.create({
    data: {
      reporterId: session.id,
      targetType: body.targetType,
      targetId: body.targetId,
      targetUserId: target.userId,
      reason: body.reason,
      details: body.details || null,
      snapshot: JSON.stringify(snapshot).slice(0, 8000),
    },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
