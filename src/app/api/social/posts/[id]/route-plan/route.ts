import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { notify } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { canSeeUser } from "@/lib/privacy";

type Ctx = { params: Promise<{ id: string }> };

async function load(postId: string, viewerId: string | null) {
  const post = await prisma.post.findUnique({
    where: { id: postId },
    select: { id: true, userId: true, user: { select: { bannedAt: true } }, route: true },
  });
  if (!post?.route || post.user.bannedAt) return { error: NextResponse.json({ error: "Rota bulunamadı" }, { status: 404 }) };
  if ((await hiddenUserIds(viewerId)).includes(post.userId)) {
    return { error: NextResponse.json({ error: "Rota bulunamadı" }, { status: 404 }) };
  }
  if (!(await canSeeUser(viewerId, post.userId))) {
    return { error: NextResponse.json({ error: "Bu hesap gizli", locked: true }, { status: 403 }) };
  }
  return { post, route: post.route };
}

/** Paylaşılan rotanın tam planı (haritada açmak için). */
export async function GET(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  const { id } = await context.params;
  const r = await load(id, session?.id ?? null);
  if ("error" in r) return r.error;
  return NextResponse.json({ title: r.route.title, plan: JSON.parse(r.route.planJson) });
}

/** Paylaşılan rotayı kendi kayıtlı rotalarına ekler. */
export async function POST(_request: NextRequest, context: Ctx) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  const { id } = await context.params;
  const r = await load(id, session.id);
  if ("error" in r) return r.error;

  const plan = JSON.parse(r.route.planJson) as {
    origin: { label: string; lat: number; lng: number };
    destination: { label: string; lat: number; lng: number };
  };
  const created = await prisma.savedRoute.create({
    data: {
      userId: session.id,
      title: r.route.title,
      originLabel: r.route.originLabel,
      originLat: plan.origin.lat,
      originLng: plan.origin.lng,
      destinationLabel: r.route.destinationLabel,
      destinationLat: plan.destination.lat,
      destinationLng: plan.destination.lng,
      planJson: r.route.planJson,
    },
    select: { id: true },
  });
  if (r.post.userId !== session.id) {
    const updated = await prisma.postRoute.update({
      where: { postId: id },
      data: { saveCount: { increment: 1 } },
      select: { saveCount: true },
    });
    await notify({ userId: r.post.userId, actorId: session.id, type: "route_save", postId: id, text: r.route.title });
    return NextResponse.json({ routeId: created.id, saveCount: updated.saveCount }, { status: 201 });
  }
  return NextResponse.json({ routeId: created.id, saveCount: r.route.saveCount }, { status: 201 });
}
