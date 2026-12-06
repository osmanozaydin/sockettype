import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { acceptRequest, declineRequest } from "@/lib/follow";
import { prisma } from "@/lib/prisma";

/** Bana gelen, onay bekleyen takip istekleri. */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const rows = await prisma.followRequest.findMany({
    where: { targetId: session.id, requester: { bannedAt: null } },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { requester: { select: { id: true, name: true, username: true, avatarUrl: true } } },
  });
  return NextResponse.json({
    requests: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      user: { ...r.requester, username: r.requester.username ?? r.requester.name },
    })),
  });
}

const schema = z.object({
  userId: z.string().min(1),
  action: z.enum(["accept", "decline"]),
});

/** { userId, action: accept | decline } */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const { userId, action } = parsed.data;
  if (action === "accept") {
    const ok = await acceptRequest(session.id, userId);
    if (!ok) return NextResponse.json({ error: "İstek bulunamadı" }, { status: 404 });
  } else {
    await declineRequest(session.id, userId);
  }
  return NextResponse.json({ ok: true });
}
