import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { moderateSocialContent } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(["working", "broken", "busy", "charged"]),
  note: z.string().trim().max(200).optional(),
});

/** "Çalışıyor / Arızalı / Dolu / Şarj ettim" bildirimi. 10 dk'da bir. */
export async function POST(request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const stationId = Number(id);
  if (!Number.isFinite(stationId)) {
    return NextResponse.json({ error: "Geçersiz istasyon" }, { status: 400 });
  }
  const g = await gate(session.id, "station");
  if (!g.ok) return NextResponse.json({ error: g.error }, { status: g.status });

  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "Geçersiz bildirim" }, { status: 400 });

  const recent = await prisma.stationReport.findFirst({
    where: { stationId, userId: session.id, createdAt: { gt: new Date(Date.now() - 10 * 60_000) } },
    select: { id: true },
  });
  if (recent) {
    return NextResponse.json(
      { error: "Bu istasyon için az önce bildirim yaptın. 10 dakika sonra tekrar deneyebilirsin." },
      { status: 429 },
    );
  }
  if (parsed.data.note) {
    const m = await moderateSocialContent({ text: parsed.data.note, kind: "comment", userId: session.id });
    if (!m.allowed) return NextResponse.json({ error: m.reason ?? "Not reddedildi" }, { status: 422 });
  }

  const report = await prisma.stationReport.create({
    data: { stationId, userId: session.id, status: parsed.data.status, note: parsed.data.note || null },
  });
  return NextResponse.json({ ok: true, id: report.id }, { status: 201 });
}
