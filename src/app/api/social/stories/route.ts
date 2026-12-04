import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { assertUserNotBanned, moderateSocialContent } from "@/lib/moderation";
import { prisma } from "@/lib/prisma";
import { publicUserSelect, STORY_TTL_MS } from "@/lib/social";

const schema = z.object({
  imageUrl: z.string().trim().min(4).max(2000),
  text: z.string().trim().max(200).optional().or(z.literal("")),
});

export async function GET() {
  const now = new Date();
  const stories = await prisma.story.findMany({
    where: { expiresAt: { gt: now }, user: { bannedAt: null } },
    orderBy: { createdAt: "desc" },
    include: { user: { select: publicUserSelect() } },
  });

  const byUser = new Map<
    string,
    {
      user: {
        id: string;
        name: string;
        username: string | null;
        bio: string | null;
        avatarUrl: string | null;
      };
      stories: Array<{
        id: string;
        imageUrl: string;
        text: string | null;
        createdAt: string;
        expiresAt: string;
      }>;
    }
  >();

  for (const story of stories) {
    const key = story.userId;
    if (!byUser.has(key)) {
      byUser.set(key, {
        user: {
          ...story.user,
          username: story.user.username ?? story.user.name,
        },
        stories: [],
      });
    }
    byUser.get(key)!.stories.push({
      id: story.id,
      imageUrl: story.imageUrl,
      text: story.text,
      createdAt: story.createdAt.toISOString(),
      expiresAt: story.expiresAt.toISOString(),
    });
  }

  return NextResponse.json({ groups: [...byUser.values()] });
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
    const moderation = await moderateSocialContent({
      text: body.text || "",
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
        imageUrl: body.imageUrl,
        text: body.text || null,
        expiresAt: new Date(Date.now() + STORY_TTL_MS),
      },
      include: { user: { select: publicUserSelect() } },
    });

    return NextResponse.json(
      {
        story: {
          id: story.id,
          imageUrl: story.imageUrl,
          text: story.text,
          createdAt: story.createdAt.toISOString(),
          expiresAt: story.expiresAt.toISOString(),
          user: {
            ...story.user,
            username: story.user.username ?? story.user.name,
          },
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
