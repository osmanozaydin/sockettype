import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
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

  const date = (article.publishedAt ?? article.createdAt).toLocaleDateString("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const minutes = Math.max(1, Math.round(article.content.split(/\s+/).length / 200));

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient ambient-news" />
      <PlatformHeader />
      <article className="mx-auto max-w-3xl px-5 pb-24 pt-8 md:px-6 md:pt-14">
        <Link href="/haberler" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          Haberler
        </Link>

        <div className="mt-8 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span
            className="grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold text-[#041021]"
            style={{ background: "var(--grad-news)" }}
          >
            {article.author.name.trim().charAt(0).toLocaleUpperCase("tr-TR")}
          </span>
          <span className="font-medium text-[var(--ink-2)]">{article.author.name}</span>
          <span className="text-[var(--faint)]">·</span>
          <span>{date}</span>
          <span className="text-[var(--faint)]">·</span>
          <span>{minutes} dk okuma</span>
        </div>

        <h1 className="font-display mt-5 text-[34px] font-extrabold leading-[1.05] md:text-[52px]">
          {article.title}
        </h1>
        <p className="mt-5 text-lg leading-relaxed text-[var(--ink-2)] md:text-xl">
          {article.summary}
        </p>

        {article.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.coverImage}
            alt=""
            className="mt-10 max-h-[460px] w-full rounded-[26px] border border-[var(--line)] object-cover"
          />
        ) : null}

        <div className="mt-10 whitespace-pre-wrap text-[16.5px] leading-[1.85] text-[var(--ink-2)]">
          {article.content}
        </div>

        <div className="mt-14 border-t border-[var(--line)] pt-8">
          <Link href="/haberler" className="btn btn-ghost">
            <ArrowLeft size={16} />
            Tüm haberler
          </Link>
        </div>
      </article>
    </div>
  );
}
