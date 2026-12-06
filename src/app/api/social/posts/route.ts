import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { hiddenUserIds } from "@/lib/blocks";
import { authorVisibleTo } from "@/lib/privacy";
import { moderateSocialContent } from "@/lib/moderation";
import { notifyMentions } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { gate } from "@/lib/restrictions";
import { buildPostRoute } from "@/lib/post-route";
import type { RoutePlan } from "@/lib/types";
import {
  ensureDefaultTopics,
  postInclude,
  serializePost,
  syncPostHashtags,
} from "@/lib/social";

const createSchema = z.object({
  text: z.string().trim().max(2200).default(""),
  imageUrl: z.string().trim().max(2000).optional().or(z.literal("")),
  topicIds: z.array(z.string()).max(5).optional(),
  /** Etiketlenen şarj istasyonları (EPDK kimliği + görünen ad) */
  stations: z
    .array(
      z.object({
        id: z.number().int().positive(),
        name: z.string().trim().min(1).max(160),
        brand: z.string().trim().max(120).nullable().optional(),
      }),
    )
    .max(3)
    .optional(),
  /** Etiketlenen şarj firmaları (ChargingBrand kimliği) */
  brandIds: z.array(z.string().min(1)).max(3).optional(),
  /** Paylaşılan kayıtlı rota (yalnızca kendi rotası) */
  routeId: z.string().min(1).max(64).optional(),
  /** Araç kulübüne paylaşım (üye olmak gerekir) */
  clubKey: z.string().min(1).max(80).optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  const sp = request.nextUrl.searchParams;
  const mode = sp.get("mode") ?? "feed";
  const hashtag = sp.get("hashtag");
  const topic = sp.get("topic");
  const userId = sp.get("userId");
  const station = sp.get("station");
  const brand = sp.get("brand");
  const club = sp.get("club");
  const limit = Math.min(Number(sp.get("limit") ?? "30") || 30, 50);
  const before = sp.get("before");

  const hidden = await hiddenUserIds(session?.id);
  const base: Record<string, unknown> = {
    user: { bannedAt: null, ...authorVisibleTo(session?.id) },
    ...(hidden.length ? { userId: { notIn: hidden } } : {}),
    ...(before ? { createdAt: { lt: new Date(before) } } : {}),
  };
  let where: Record<string, unknown> = base;

  if (mode === "saved") {
    if (!session) return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
    const saved = await prisma.savedPost.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { postId: true },
    });
    const order = saved.map((s) => s.postId);
    const posts = await prisma.post.findMany({
      where: { ...base, id: { in: order } },
      include: postInclude(session.id),
    });
    posts.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    return NextResponse.json({ posts: posts.map((p) => serializePost(p, session.id)) });
  }

  if (hashtag) {
    where = {
      ...base,
      hashtags: { some: { hashtag: { tag: hashtag.toLocaleLowerCase("tr-TR") } } },
    };
  } else if (topic) {
    where = { ...base, topics: { some: { topic: { slug: topic } } } };
  } else if (station && Number.isFinite(Number(station))) {
    where = { ...base, stationTags: { some: { stationId: Number(station) } } };
  } else if (brand) {
    where = { ...base, brandTags: { some: { brandId: brand } } };
  } else if (userId) {
    where = hidden.includes(userId) ? { id: "__none__" } : { ...base, userId };
  } else if (club) {
    where = { ...base, clubKey: club };
  } else if (mode === "clubs") {
    const mine = session
      ? await prisma.clubMember.findMany({ where: { userId: session.id }, select: { clubKey: true } })
      : [];
    where = { ...base, clubKey: { in: mine.map((m) => m.clubKey) } };
  } else if (mode === "routes") {
    where = { ...base, route: { isNot: null } };
  } else if (mode === "following" && session) {
    const follows = await prisma.follow.findMany({
      where: { followerId: session.id },
      select: { followingId: true },
    });
    const ids = follows.map((f) => f.followingId).filter((id) => !hidden.includes(id));
    where = { ...base, userId: { in: [...ids, session.id] } };
  }

  const posts = await prisma.post.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: limit,
    include: postInclude(session?.id),
  });

  return NextResponse.json({
    posts: posts.map((p) => serializePost(p, session?.id)),
  });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const g = await gate(session.id, "post");
    if (!g.ok) {
      return NextResponse.json({ error: g.error }, { status: g.status });
    }

    await ensureDefaultTopics();
    const body = createSchema.parse(await request.json());
    const saved = body.routeId
      ? await prisma.savedRoute.findFirst({ where: { id: body.routeId, userId: session.id } })
      : null;
    if (body.clubKey) {
      const member = await prisma.clubMember.findUnique({
        where: { userId_clubKey: { userId: session.id, clubKey: body.clubKey } },
      });
      if (!member) {
        return NextResponse.json({ error: "Bu kulübe paylaşmak için önce katıl" }, { status: 403 });
      }
    }
    if (body.routeId && !saved) {
      return NextResponse.json({ error: "Rota bulunamadı" }, { status: 404 });
    }
    if (!body.text && !body.imageUrl && !saved) {
      return NextResponse.json({ error: "Metin, görsel ya da rota ekleyin" }, { status: 400 });
    }
    const moderation = await moderateSocialContent({
      text: body.text,
      kind: body.text ? "post" : "story",
      userId: session.id,
    });
    if (!moderation.allowed) {
      return NextResponse.json(
        { error: moderation.reason ?? "İçerik reddedildi", moderated: true },
        { status: 422 },
      );
    }

    const brandIds = body.brandIds?.length
      ? (
          await prisma.chargingBrand.findMany({
            where: { id: { in: body.brandIds } },
            select: { id: true },
          })
        ).map((b) => b.id)
      : [];
    const stations = [...new Map((body.stations ?? []).map((s) => [s.id, s])).values()];

    const post = await prisma.post.create({
      data: {
        userId: session.id,
        text: body.text,
        imageUrl: body.imageUrl || null,
        clubKey: body.clubKey ?? null,
        topics: body.topicIds?.length
          ? { create: body.topicIds.map((topicId) => ({ topicId })) }
          : undefined,
        stationTags: stations.length
          ? {
              create: stations.map((s) => ({
                stationId: s.id,
                name: s.name,
                brand: s.brand ?? null,
              })),
            }
          : undefined,
        brandTags: brandIds.length
          ? { create: brandIds.map((brandId) => ({ brandId })) }
          : undefined,
        route: saved
          ? {
              create: buildPostRoute({
                title: saved.title,
                originLabel: saved.originLabel,
                destinationLabel: saved.destinationLabel,
                plan: JSON.parse(saved.planJson) as RoutePlan,
              }),
            }
          : undefined,
      },
      select: { id: true },
    });

    await syncPostHashtags(post.id, body.text);
    await notifyMentions({ text: body.text, actorId: session.id, postId: post.id });

    const refreshed = await prisma.post.findUniqueOrThrow({
      where: { id: post.id },
      include: postInclude(session.id),
    });

    return NextResponse.json(
      { post: serializePost(refreshed, session.id) },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz gönderi" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Gönderi oluşturulamadı" }, { status: 500 });
  }
}
