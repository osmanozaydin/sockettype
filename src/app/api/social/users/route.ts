import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** Etiketleme için kullanıcı arama: /api/social/users?q=osm */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().replace(/^@/, "").slice(0, 40);
  if (!q) return NextResponse.json({ users: [] });
  const users = await prisma.user.findMany({
    where: {
      bannedAt: null,
      username: { not: null },
      OR: [{ username: { contains: q.toLowerCase() } }, { name: { contains: q } }],
    },
    orderBy: { username: "asc" },
    take: 12,
    select: { id: true, name: true, username: true, avatarUrl: true },
  });
  return NextResponse.json({
    users: users.map((u) => ({ ...u, username: u.username ?? u.name })),
  });
}
