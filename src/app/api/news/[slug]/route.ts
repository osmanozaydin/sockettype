import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: NextRequest, context: Ctx) {
  const { slug } = await context.params;
  const article = await prisma.newsArticle.findFirst({
    where: { slug, published: true },
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      content: true,
      coverImage: true,
      publishedAt: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  });

  if (!article) {
    return NextResponse.json({ error: "Haber bulunamadı" }, { status: 404 });
  }

  return NextResponse.json({
    article: {
      ...article,
      publishedAt: (article.publishedAt ?? article.createdAt).toISOString(),
      createdAt: article.createdAt.toISOString(),
    },
  });
}
