import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { applyUserAction, deleteReportedContent } from "@/lib/admin-moderation";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { activeRestrictions } from "@/lib/restrictions";

/** Şikayet kuyruğu: ?status=open|resolved|dismissed|all — aynı içerik için şikayetler gruplanır. */
export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  const status = request.nextUrl.searchParams.get("status") ?? "open";

  const reports = await prisma.report.findMany({
    where: status === "all" ? {} : { status },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: {
      reporter: { select: { id: true, name: true, username: true } },
      targetUser: {
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          avatarUrl: true,
          role: true,
          bannedAt: true,
          banReason: true,
          bannedUntil: true,
          postBanUntil: true,
          commentBanUntil: true,
          followBanUntil: true,
          dmBanUntil: true,
          _count: { select: { reportsAgainst: true, posts: true } },
        },
      },
    },
  });

  const groups = new Map<string, {
    key: string;
    targetType: string;
    targetId: string;
    reports: typeof reports;
  }>();
  for (const r of reports) {
    const key = `${r.targetType}:${r.targetId}`;
    if (!groups.has(key)) groups.set(key, { key, targetType: r.targetType, targetId: r.targetId, reports: [] });
    groups.get(key)!.reports.push(r);
  }

  // İçerik hâlâ duruyor mu?
  const exists = async (type: string, id: string) => {
    switch (type) {
      case "post": return Boolean(await prisma.post.findUnique({ where: { id }, select: { id: true } }));
      case "comment": return Boolean(await prisma.comment.findUnique({ where: { id }, select: { id: true } }));
      case "story": return Boolean(await prisma.story.findUnique({ where: { id }, select: { id: true } }));
      case "station_comment": return Boolean(await prisma.stationComment.findUnique({ where: { id }, select: { id: true } }));
      case "message": return Boolean(await prisma.dmMessage.findUnique({ where: { id }, select: { id: true } }));
      case "user": return Boolean(await prisma.user.findUnique({ where: { id }, select: { id: true } }));
    }
    return false;
  };

  const counts = await prisma.report.groupBy({ by: ["status"], _count: { status: true } });

  return NextResponse.json({
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count.status])),
    groups: await Promise.all(
      [...groups.values()].map(async (g) => {
        const first = g.reports[0];
        const tu = first.targetUser;
        return {
          key: g.key,
          targetType: g.targetType,
          targetId: g.targetId,
          contentExists: await exists(g.targetType, g.targetId),
          snapshot: first.snapshot ? JSON.parse(first.snapshot) : null,
          status: first.status,
          resolution: first.resolution,
          lastAt: first.createdAt.toISOString(),
          reasons: [...new Set(g.reports.map((r) => r.reason))],
          reports: g.reports.map((r) => ({
            id: r.id,
            reason: r.reason,
            details: r.details,
            status: r.status,
            createdAt: r.createdAt.toISOString(),
            reporter: { ...r.reporter, username: r.reporter.username ?? r.reporter.name },
          })),
          targetUser: tu
            ? {
                id: tu.id,
                name: tu.name,
                username: tu.username ?? tu.name,
                email: tu.email,
                avatarUrl: tu.avatarUrl,
                role: tu.role,
                banReason: tu.banReason,
                reportCount: tu._count.reportsAgainst,
                postCount: tu._count.posts,
                restrictions: activeRestrictions(tu),
              }
            : null,
        };
      }),
    ),
  });
}

const schema = z.object({
  reportIds: z.array(z.string().min(1)).min(1).max(100),
  action: z.enum([
    "dismiss",
    "delete_content",
    "warn",
    "ban",
    "restrict",
    "delete_user",
    "reopen",
  ]),
  days: z.number().int().min(1).max(3650).nullable().optional(),
  kind: z.enum(["post", "comment", "follow", "dm"]).optional(),
  note: z.string().trim().max(500).optional(),
  /** İçerik silme ile birlikte kullanıcı yaptırımı da uygulanabilir */
  alsoDeleteContent: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz istek" }, { status: 400 });
  const b = parsed.data;

  const reports = await prisma.report.findMany({ where: { id: { in: b.reportIds } } });
  if (!reports.length) return NextResponse.json({ error: "Şikayet bulunamadı" }, { status: 404 });

  if (b.action === "reopen") {
    await prisma.report.updateMany({
      where: { id: { in: b.reportIds } },
      data: { status: "open", resolution: null, resolvedAt: null, resolvedById: null },
    });
    return NextResponse.json({ ok: true });
  }

  const targetUserId = reports[0].targetUserId;
  const contentTargets = [...new Map(reports.map((r) => [`${r.targetType}:${r.targetId}`, r])).values()];
  let resolution = "";

  if (b.action === "dismiss") {
    resolution = "Kural ihlali bulunmadı";
  } else {
    if (b.action === "delete_content" || b.alsoDeleteContent) {
      for (const r of contentTargets) {
        if (r.targetType !== "user") await deleteReportedContent(r.targetType, r.targetId);
      }
      resolution = "İçerik kaldırıldı";
      if (targetUserId && b.action === "delete_content") {
        await notify({
          userId: targetUserId,
          type: "moderation",
          text: `Paylaşımın topluluk kurallarını ihlal ettiği için kaldırıldı.${b.note ? ` Not: ${b.note}` : ""}`,
        });
      }
    }
    if (b.action !== "delete_content") {
      if (!targetUserId) return NextResponse.json({ error: "Hedef kullanıcı yok" }, { status: 400 });
      const err = await applyUserAction(
        admin.id,
        targetUserId,
        b.action === "warn"
          ? { action: "warn", reason: b.note || "Topluluk kurallarına dikkat et." }
          : b.action === "ban"
            ? { action: "ban", days: b.days ?? null, reason: b.note }
            : b.action === "restrict"
              ? { action: "restrict", kind: b.kind ?? "post", days: b.days ?? 7, reason: b.note }
              : { action: "delete_user" },
      );
      if (err) return NextResponse.json({ error: err }, { status: 400 });
      const label =
        b.action === "warn"
          ? "Kullanıcı uyarıldı"
          : b.action === "ban"
            ? b.days
              ? `Hesap ${b.days} gün askıya alındı`
              : "Hesap kalıcı banlandı"
            : b.action === "restrict"
              ? `${b.days ?? 7} gün ${b.kind ?? "post"} kısıtı`
              : "Kullanıcı silindi";
      resolution = resolution ? `${resolution} · ${label}` : label;
    }
  }
  if (b.note) resolution += ` — ${b.note}`;

  const status = b.action === "dismiss" ? "dismissed" : "resolved";
  // Kullanıcı silindiyse şikayet kayıtları SetNull ile kalır
  await prisma.report.updateMany({
    where: { id: { in: b.reportIds } },
    data: { status, resolution, resolvedAt: new Date(), resolvedById: admin.id },
  });

  // Şikayet edenlere geri bildirim (hangi yaptırım olduğu söylenmez)
  for (const reporterId of new Set(reports.map((r) => r.reporterId))) {
    await notify({
      userId: reporterId,
      type: "report_resolved",
      text:
        status === "dismissed"
          ? "Şikayetini inceledik; topluluk kurallarına aykırı bir durum bulamadık."
          : "Şikayetini inceledik ve gerekli işlemi yaptık. Teşekkürler.",
    });
  }

  return NextResponse.json({ ok: true, resolution });
}
