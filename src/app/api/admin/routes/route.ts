import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const routes = await prisma.savedRoute.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      user: { select: { id: true, email: true, name: true } },
    },
  });

  return NextResponse.json({
    routes: routes.map((r) => ({
      id: r.id,
      title: r.title,
      originLabel: r.originLabel,
      destinationLabel: r.destinationLabel,
      createdAt: r.createdAt,
      user: r.user,
    })),
  });
}
