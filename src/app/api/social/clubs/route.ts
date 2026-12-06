import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { allClubs, clubMemberCounts, findClub, suggestedClubKeys } from "@/lib/clubs";
import { prisma } from "@/lib/prisma";

/**
 * Araç kulüpleri: üye olunanlar, garaja göre önerilenler ve tüm liste.
 * ?q= ile kulüp aranır.
 */
export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  const q = request.nextUrl.searchParams.get("q")?.trim().toLocaleLowerCase("tr-TR") ?? "";
  const counts = await clubMemberCounts();
  const [joinedRows, suggested] = session
    ? await Promise.all([
        prisma.clubMember.findMany({ where: { userId: session.id }, select: { clubKey: true }, orderBy: { createdAt: "asc" } }),
        suggestedClubKeys(session.id),
      ])
    : [[], [] as string[]];
  const joined = new Set(joinedRows.map((r) => r.clubKey));
  const ownSet = new Set(suggested);
  const view = (key: string) => {
    const c = findClub(key);
    return c ? { ...c, members: counts.get(key) ?? 0, joined: joined.has(key), ownsVehicle: ownSet.has(key) } : null;
  };
  const clubs = allClubs()
    .filter((c) => !q || c.name.toLocaleLowerCase("tr-TR").includes(q))
    .map((c) => view(c.key)!)
    .sort((a, b) => Number(b.ownsVehicle) - Number(a.ownsVehicle) || b.members - a.members || a.name.localeCompare(b.name, "tr"));

  return NextResponse.json({
    joined: [...joined].map(view).filter(Boolean),
    suggested: suggested.filter((k) => !joined.has(k)).map(view).filter(Boolean),
    clubs,
  });
}

const bodySchema = z.object({ clubKey: z.string().min(1).max(80), join: z.boolean() });

/** Kulübe katıl / ayrıl. */
export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success || !findClub(body.data.clubKey)) {
    return NextResponse.json({ error: "Kulüp bulunamadı" }, { status: 404 });
  }
  const key = { userId_clubKey: { userId: session.id, clubKey: body.data.clubKey } };
  if (body.data.join) {
    await prisma.clubMember.upsert({ where: key, create: { userId: session.id, clubKey: body.data.clubKey }, update: {} });
  } else {
    await prisma.clubMember.deleteMany({ where: { userId: session.id, clubKey: body.data.clubKey } });
  }
  const members = await prisma.clubMember.count({ where: { clubKey: body.data.clubKey } });
  return NextResponse.json({ joined: body.data.join, members });
}
