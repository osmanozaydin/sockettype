import { prisma } from "@/lib/prisma";
import { extractHashtags } from "@/lib/slug";
import { findClub } from "@/lib/clubs";
import { postRouteSelect, serializePostRoute } from "@/lib/post-route";

function clubView(key: string) {
  const c = findClub(key);
  return c ? { key: c.key, name: c.name } : null;
}

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export async function ensureUniqueUsername(base: string): Promise<string> {
  const cleaned = base.replace(/[^a-z0-9_]/gi, "").toLowerCase().slice(0, 20) || "user";
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? cleaned : `${cleaned}${i + 1}`.slice(0, 24);
    const exists = await prisma.user.findUnique({ where: { username: candidate } });
    if (!exists) return candidate;
  }
  return `${cleaned}${Date.now().toString(36)}`.slice(0, 24);
}

export async function syncPostHashtags(postId: string, text: string) {
  const tags = extractHashtags(text);
  await prisma.postHashtag.deleteMany({ where: { postId } });
  if (!tags.length) return;

  for (const tag of tags) {
    const hashtag = await prisma.hashtag.upsert({
      where: { tag },
      create: { tag },
      update: {},
    });
    await prisma.postHashtag.create({
      data: { postId, hashtagId: hashtag.id },
    });
  }
}

export async function ensureDefaultTopics() {
  const defaults = [
    {
      name: "Şarj",
      slug: "sarj",
      description: "Şarj istasyonları, fiyatlar ve deneyimler",
    },
    {
      name: "Araçlar",
      slug: "araclar",
      description: "Elektrikli araç modelleri ve incelemeler",
    },
    {
      name: "Yolculuk",
      slug: "yolculuk",
      description: "Uzun yol, rota ve mola önerileri",
    },
    {
      name: "Teknoloji",
      slug: "teknoloji",
      description: "Batarya, yazılım ve EV ekosistemi",
    },
    {
      name: "Kampanyalar",
      slug: "kampanyalar",
      description: "İndirimler ve operatör kampanyaları",
    },
  ];
  for (const topic of defaults) {
    await prisma.topic.upsert({
      where: { slug: topic.slug },
      create: topic,
      update: {
        name: topic.name,
        description: topic.description,
      },
    });
  }
}

export function publicUserSelect() {
  return {
    id: true,
    name: true,
    username: true,
    bio: true,
    avatarUrl: true,
  } as const;
}

/** Gönderi listelerinde ortak include (izleyiciye göre kaydetme bilgisi dahil) */
export function postInclude(viewerId?: string | null) {
  return {
    user: { select: publicUserSelect() },
    likes: { select: { userId: true } },
    comments: { select: { id: true } },
    hashtags: { include: { hashtag: { select: { tag: true } } } },
    topics: {
      include: { topic: { select: { id: true, name: true, slug: true } } },
    },
    stationTags: { select: { stationId: true, name: true, brand: true } },
    brandTags: { include: { brand: { select: { id: true, name: true } } } },
    route: { select: postRouteSelect },
    saves: { where: { userId: viewerId ?? "__none__" }, select: { userId: true } },
    _count: { select: { likes: true, comments: true } },
  } as const;
}

export function serializePost<
  T extends {
    id: string;
    text: string;
    imageUrl: string | null;
    createdAt: Date;
    user: {
      id: string;
      name: string;
      username: string | null;
      bio: string | null;
      avatarUrl: string | null;
    };
    likes: { userId: string }[];
    comments: unknown[];
    hashtags?: { hashtag: { tag: string } }[];
    topics?: { topic: { id: string; name: string; slug: string } }[];
    stationTags?: { stationId: number; name: string; brand: string | null }[];
    brandTags?: { brand: { id: string; name: string } }[];
    route?: Parameters<typeof serializePostRoute>[0];
    clubKey?: string | null;
    saves?: { userId: string }[];
    _count?: { likes: number; comments: number };
  },
>(post: T, viewerId?: string | null) {
  const likeCount = post._count?.likes ?? post.likes.length;
  const commentCount = post._count?.comments ?? post.comments.length;
  return {
    id: post.id,
    text: post.text,
    imageUrl: post.imageUrl,
    createdAt: post.createdAt.toISOString(),
    user: {
      ...post.user,
      username: post.user.username ?? post.user.name,
    },
    likeCount,
    commentCount,
    likedByMe: viewerId
      ? post.likes.some((l) => l.userId === viewerId)
      : false,
    savedByMe: viewerId ? (post.saves ?? []).some((s) => s.userId === viewerId) : false,
    hashtags: (post.hashtags ?? []).map((h) => h.hashtag.tag),
    topics: (post.topics ?? []).map((t) => t.topic),
    stations: (post.stationTags ?? []).map((t) => ({
      id: t.stationId,
      name: t.name,
      brand: t.brand,
    })),
    brands: (post.brandTags ?? []).map((t) => t.brand),
    route: serializePostRoute(post.route),
    club: post.clubKey ? clubView(post.clubKey) : null,
  };
}
