import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { authorVisibleTo } from "@/lib/privacy";
import { prisma } from "@/lib/prisma";
import { postInclude, serializePost } from "@/lib/social";

type Ctx = { params: Promise<{ id: string }> };

const userSel = { id: true, name: true, username: true, avatarUrl: true } as const;

/**
 * İstasyonun topluluk özeti: son 24 saatteki durum bildirimleri, yorumlar,
 * ortalama puan ve istasyonun etiketlendiği gönderiler.
 */
export async function GET(_request: NextRequest, context: Ctx) {
  const { id } = await context.params;
  const stationId = Number(id);
  if (!Number.isFinite(stationId)) {
    return NextResponse.json({ error: "Geçersiz istasyon" }, { status: 400 });
  }
  const session = await getSessionUser();
  const hidden = await hiddenUserIds(session?.id);
  const notHidden = hidden.length ? { userId: { notIn: hidden } } : {};
  const since = new Date(Date.now() - 24 * 3600_000);

  const [reports, comments, rating, posts, recentCounts] = await Promise.all([
    prisma.stationReport.findMany({
      where: { stationId, user: { bannedAt: null }, ...notHidden },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { user: { select: userSel } },
    }),
    prisma.stationComment.findMany({
      where: { stationId, user: { bannedAt: null }, ...notHidden },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: userSel } },
    }),
    prisma.stationComment.aggregate({
      where: { stationId, rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    }),
    prisma.post.findMany({
      where: {
        stationTags: { some: { stationId } },
        user: { bannedAt: null, ...authorVisibleTo(session?.id) },
        ...notHidden,
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: postInclude(session?.id),
    }),
    prisma.stationReport.groupBy({
      by: ["status"],
      where: { stationId, createdAt: { gt: since } },
      _count: { status: true },
    }),
  ]);

  const latest = reports[0];
  const pub = (u: { id: string; name: string; username: string | null; avatarUrl: string | null }) => ({
    ...u,
    username: u.username ?? u.name,
  });

  return NextResponse.json({
    status: latest
      ? { status: latest.status, at: latest.createdAt.toISOString(), note: latest.note }
      : null,
    last24h: Object.fromEntries(recentCounts.map((r) => [r.status, r._count.status])),
    rating: rating._count.rating
      ? { avg: Math.round((rating._avg.rating ?? 0) * 10) / 10, count: rating._count.rating }
      : null,
    reports: reports.map((r) => ({
      id: r.id,
      status: r.status,
      note: r.note,
      createdAt: r.createdAt.toISOString(),
      user: pub(r.user),
    })),
    comments: comments.map((c) => ({
      id: c.id,
      text: c.text,
      imageUrl: c.imageUrl,
      rating: c.rating,
      createdAt: c.createdAt.toISOString(),
      user: pub(c.user),
      mine: session?.id === c.userId,
    })),
    posts: posts.map((p) => serializePost(p, session?.id)),
  });
}
