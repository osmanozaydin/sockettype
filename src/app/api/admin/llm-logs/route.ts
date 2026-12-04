import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const kind = request.nextUrl.searchParams.get("kind")?.trim();
  const status = request.nextUrl.searchParams.get("status")?.trim();
  const take = Math.min(
    200,
    Math.max(20, Number(request.nextUrl.searchParams.get("limit") || 80)),
  );

  const logs = await prisma.llmLog.findMany({
    where: {
      ...(kind ? { kind } : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });

  return NextResponse.json({
    logs: logs.map((l) => ({
      id: l.id,
      provider: l.provider,
      kind: l.kind,
      model: l.model,
      status: l.status,
      durationMs: l.durationMs,
      error: l.error,
      createdAt: l.createdAt,
      user: l.user,
      requestJson: l.requestJson,
      responseJson: l.responseJson,
    })),
  });
}
