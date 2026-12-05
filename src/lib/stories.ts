import { z } from "zod";
import { prisma } from "@/lib/prisma";

/**
 * Hikaye katmanları. Konumlar karenin (9:16) genişlik/yüksekliğine göre 0–1
 * aralığında, `size` ise kare genişliğine oranla yazı boyutudur. Böylece
 * hikaye her ekran boyutunda aynı yerleşimle çizilir.
 */
const base = {
  id: z.string().trim().min(1).max(40),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  size: z.number().min(0.03).max(0.2),
  rotation: z.number().min(-180).max(180).default(0),
};

export const storyOverlaySchema = z.discriminatedUnion("type", [
  z.object({
    ...base,
    type: z.literal("text"),
    text: z.string().trim().min(1).max(200),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    style: z.enum(["plain", "solid", "soft"]).default("plain"),
  }),
  z.object({
    ...base,
    type: z.literal("location"),
    label: z.string().trim().min(1).max(80),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
  }),
  z.object({
    ...base,
    type: z.literal("mention"),
    username: z.string().trim().min(1).max(40),
    userId: z.string().optional(),
  }),
]);

export type StoryOverlay = z.infer<typeof storyOverlaySchema>;

export const storyOverlaysSchema = z.array(storyOverlaySchema).max(20);

/** Etiketlenen kullanıcı adlarını doğrular; olmayanları düşürür ve userId ekler. */
export async function resolveMentions(overlays: StoryOverlay[]): Promise<StoryOverlay[]> {
  const names = [
    ...new Set(
      overlays
        .filter((o) => o.type === "mention")
        .map((o) => (o as { username: string }).username.replace(/^@/, "").toLowerCase()),
    ),
  ];
  if (!names.length) return overlays;
  const users = await prisma.user.findMany({
    where: { username: { in: names }, bannedAt: null },
    select: { id: true, username: true },
  });
  const byName = new Map(users.map((u) => [u.username!.toLowerCase(), u]));
  return overlays.flatMap((o): StoryOverlay[] => {
    if (o.type !== "mention") return [o];
    const user = byName.get(o.username.replace(/^@/, "").toLowerCase());
    return user ? [{ ...o, username: user.username!, userId: user.id }] : [];
  });
}

/**
 * Moderasyona gidecek metin: yazılar + konum. Etiketler var olan hesaplara
 * çözümlendiği için denetlenmez (model kullanıcı adlarında yanlış alarm veriyor).
 */
export function overlayText(overlays: StoryOverlay[]) {
  return overlays
    .flatMap((o) => (o.type === "text" ? [o.text] : o.type === "location" ? [o.label] : []))
    .join("\n");
}

export function parseOverlays(raw: string | null): StoryOverlay[] {
  if (!raw) return [];
  try {
    const parsed = storyOverlaysSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function serializeStory(story: {
  id: string;
  imageUrl: string;
  mediaType: string;
  overlays: string | null;
  text: string | null;
  createdAt: Date;
  expiresAt: Date;
}) {
  return {
    id: story.id,
    imageUrl: story.imageUrl,
    mediaUrl: story.imageUrl,
    mediaType: story.mediaType === "video" ? ("video" as const) : ("image" as const),
    overlays: parseOverlays(story.overlays),
    text: story.text,
    createdAt: story.createdAt.toISOString(),
    expiresAt: story.expiresAt.toISOString(),
  };
}
