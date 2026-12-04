import Link from "next/link";
import { notFound } from "next/navigation";
import { PlatformHeader } from "@/components/PlatformHeader";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export default async function HaberDetailPage({ params }: Props) {
  const { slug } = await params;
  const article = await prisma.newsArticle.findFirst({
    where: { slug, published: true },
    include: { author: { select: { name: true } } },
  });
  if (!article) notFound();

  return (
    <div className="min-h-dvh">
      <PlatformHeader />
      <article className="mx-auto max-w-3xl px-4 py-10">
        <Link
          href="/haberler"
          className="text-sm font-semibold text-[var(--accent)]"
        >
          ← Haberler
        </Link>
        <p className="mt-6 text-xs text-[var(--muted)]">
          {(article.publishedAt ?? article.createdAt).toLocaleDateString("tr-TR")}{" "}
          · {article.author.name}
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-extrabold leading-tight">
          {article.title}
        </h1>
        <p className="mt-4 text-lg text-[var(--muted)]">{article.summary}</p>
        {article.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.coverImage}
            alt=""
            className="mt-8 max-h-[420px] w-full rounded-[1.5rem] object-cover"
          />
        ) : null}
        <div className="prose prose-neutral mt-8 max-w-none whitespace-pre-wrap text-[15px] leading-7">
          {article.content}
        </div>
      </article>
    </div>
  );
}
