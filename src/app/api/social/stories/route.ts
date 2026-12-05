import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { assertUserNotBanned, moderateSocialContent } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { publicUserSelect, STORY_TTL_MS } from "@/lib/social";
import {
  overlayText,
  resolveMentions,
  serializeStory,
  storyOverlaysSchema,
} from "@/lib/stories";

const schema = z.object({
  // Geriye dönük: eski istemciler imageUrl gönderir
  mediaUrl: z.string().trim().min(4).max(2000).optional(),
  imageUrl: z.string().trim().min(4).max(2000).optional(),
  mediaType: z.enum(["image", "video"]).default("image"),
  overlays: storyOverlaysSchema.default([]),
  text: z.string().trim().max(200).optional().or(z.literal("")),
});

type PublicUser = {
  id: string;
  name: string;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
};

export async function GET() {
  const now = new Date();
  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: now }, user: { bannedAt: null } },
    // Kullanıcının hikayeleri eskiden yeniye oynar; gruplar en yeni hikayeye göre sıralanır
    orderBy: { createdAt: "asc" },
    include: { user: { select: publicUserSelect() } },
  });

  const byUser = new Map<
    string,
    { user: PublicUser & { username: string }; stories: ReturnType<typeof serializeStory>[] }
  >();

  for (const story of stories) {
    if (!byUser.has(story.userId)) {
      byUser.set(story.userId, {
        user: { ...story.user, username: story.user.username ?? story.user.name },
        stories: [],
      });
    }
    byUser.get(story.userId)!.stories.push(serializeStory(story));
  }

  const groups = [...byUser.values()].sort((a, b) =>
    b.stories[b.stories.length - 1].createdAt.localeCompare(
      a.stories[a.stories.length - 1].createdAt,
    ),
  );
  return NextResponse.json({ groups });
}

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Giriş gerekli" }, { status: 401 });
  }

  try {
    const ban = await assertUserNotBanned(session.id);
    if (!ban.ok) {
      return NextResponse.json({ error: ban.error }, { status: 403 });
    }

    const body = schema.parse(await request.json());
    const mediaUrl = body.mediaUrl ?? body.imageUrl;
    if (!mediaUrl || !mediaUrl.startsWith("/uploads/stories/")) {
      return NextResponse.json({ error: "Hikaye için fotoğraf ya da video gerekli" }, { status: 400 });
    }
    const isVideo = /\.(mp4|mov|webm)$/i.test(mediaUrl);
    if ((body.mediaType === "video") !== isVideo) {
      return NextResponse.json({ error: "Medya türü uyuşmuyor" }, { status: 400 });
    }

    const overlays = await resolveMentions(body.overlays);
    const moderation = await moderateSocialContent({
      text: [body.text || "", overlayText(overlays)].filter(Boolean).join("\n"),
      kind: "story",
      userId: session.id,
    });
    if (!moderation.allowed) {
      return NextResponse.json(
        { error: moderation.reason ?? "İçerik reddedildi", moderated: true },
        { status: 422 },
      );
    }

    const story = await prisma.story.create({
      data: {
        userId: session.id,
        imageUrl: mediaUrl,
        mediaType: body.mediaType,
        overlays: overlays.length ? JSON.stringify(overlays) : null,
        text: body.text || null,
        expiresAt: new Date(Date.now() + STORY_TTL_MS),
      },
      include: { user: { select: publicUserSelect() } },
    });

    return NextResponse.json(
      {
        story: {
          ...serializeStory(story),
          user: { ...story.user, username: story.user.username ?? story.user.name },
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz hikaye" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Hikaye oluşturulamadı" }, { status: 500 });
  }
}
