import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";

const schema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().min(10).max(400),
  content: z.string().trim().min(20).max(50_000),
  coverImage: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .or(z.literal("")),
  published: z.boolean().optional(),
  slug: z.string().trim().max(120).optional(),
});

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const articles = await prisma.newsArticle.findMany({
    orderBy: { createdAt: "desc" },
    include: { author: { select: { name: true, email: true } } },
  });

  return NextResponse.json({
    articles: articles.map((a) => ({
      ...a,
      publishedAt: a.publishedAt?.toISOString() ?? null,
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
    })),
  });
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  try {
    const body = schema.parse(await request.json());
    let slug = slugify(body.slug || body.title) || `haber-${Date.now()}`;
    const existing = await prisma.newsArticle.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Date.now().toString(36)}`;

    const published = body.published ?? false;
    const article = await prisma.newsArticle.create({
      data: {
        title: body.title,
        slug,
        summary: body.summary,
        content: body.content,
        coverImage: body.coverImage || null,
        published,
        publishedAt: published ? new Date() : null,
        authorId: admin.id,
      },
    });

    return NextResponse.json({ article }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz haber verisi" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Haber kaydedilemedi" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const patchSchema = schema.partial().extend({
    id: z.string().min(1),
  });

  try {
    const body = patchSchema.parse(await request.json());
    const current = await prisma.newsArticle.findUnique({
      where: { id: body.id },
    });
    if (!current) {
      return NextResponse.json({ error: "Haber yok" }, { status: 404 });
    }

    const published =
      body.published === undefined ? current.published : body.published;
    let publishedAt = current.publishedAt;
    if (published && !current.published) publishedAt = new Date();
    if (!published) publishedAt = null;

    const article = await prisma.newsArticle.update({
      where: { id: body.id },
      data: {
        title: body.title ?? current.title,
        summary: body.summary ?? current.summary,
        content: body.content ?? current.content,
        coverImage:
          body.coverImage === undefined
            ? current.coverImage
            : body.coverImage || null,
        published,
        publishedAt,
      },
    });

    return NextResponse.json({ article });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Geçersiz güncelleme" }, { status: 400 });
    }
    console.error(error);
    return NextResponse.json({ error: "Güncellenemedi" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Yetkisiz" }, { status: 403 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id gerekli" }, { status: 400 });
  }

  await prisma.newsArticle.delete({ where: { id } }).catch(() => null);
  return NextResponse.json({ ok: true });
}
