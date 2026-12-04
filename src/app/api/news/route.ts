import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const limit = Math.min(
    Number(request.nextUrl.searchParams.get("limit") ?? "20") || 20,
    50,
  );
  const articles = await prisma.newsArticle.findMany({
    where: { published: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: {
      id: true,
      title: true,
      slug: true,
      summary: true,
      coverImage: true,
      publishedAt: true,
      createdAt: true,
      author: { select: { name: true } },
    },
  });

  return NextResponse.json({
    articles: articles.map((a) => ({
      ...a,
      publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
      createdAt: a.createdAt.toISOString(),
    })),
  });
}
