import Link from "next/link";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { PlatformHeader } from "@/components/PlatformHeader";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function fmt(d: Date) {
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

export default async function HaberlerPage() {
  const articles = await prisma.newsArticle.findMany({
    where: { published: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 40,
  });

  const [featured, ...rest] = articles;

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient ambient-news" />
      <PlatformHeader />
      <main className="mx-auto max-w-6xl px-5 pb-20 pt-8 md:px-6 md:pt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="badge badge-blue">
              <Newspaper size={12} />
              Gündem
            </span>
            <h1 className="font-display mt-4 text-[34px] leading-[0.95] md:text-[48px]">
              EV Haberleri
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[var(--muted)] md:text-base">
              Elektrikli araçlar, şarj ağı ve mobilite dünyasından seçilmiş gelişmeler.
            </p>
          </div>
          {articles.length > 0 && (
            <p className="num text-sm text-[var(--faint)]">{articles.length} haber</p>
          )}
        </div>

        {featured ? (
          <Link
            href={`/haberler/${featured.slug}`}
            className="group relative mt-10 block overflow-hidden rounded-[20px] border border-[var(--line)]"
          >
            <div className="relative h-[340px] md:h-[460px]">
              {featured.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={featured.coverImage}
                  alt=""
                  className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="h-full w-full" style={{ background: "var(--grad-news)" }} />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
            </div>
            <div className="absolute inset-x-0 bottom-0 p-6 md:p-10">
              <div className="flex items-center gap-2">
                <span className="badge bg-[var(--surface)] text-[var(--ink)]">Öne çıkan</span>
                <span className="text-xs text-white/70">
                  {fmt(featured.publishedAt ?? featured.createdAt)}
                </span>
              </div>
              <h2 className="font-display mt-3 max-w-3xl text-[28px] leading-[1.08] md:text-[40px]">
                {featured.title}
              </h2>
              <p className="mt-3 line-clamp-2 max-w-2xl text-[15px] leading-relaxed text-white/75">
                {featured.summary}
              </p>
            </div>
            <span className="absolute right-5 top-5 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition group-hover:bg-[var(--surface-hover)] group-hover:text-[var(--ink)]">
              <ArrowUpRight size={20} />
            </span>
          </Link>
        ) : (
          <div className="mt-10 flex flex-col items-center rounded-[20px] border border-dashed border-[var(--line-strong)] px-6 py-20 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Newspaper size={24} />
            </span>
            <p className="mt-4 font-semibold">Henüz yayınlanmış haber yok</p>
            <p className="mt-1 text-sm text-[var(--muted)]">Yeni haberler yayınlandıkça burada görünür.</p>
          </div>
        )}

        {rest.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((article) => (
              <Link
                key={article.id}
                href={`/haberler/${article.slug}`}
                className="group panel flex flex-col overflow-hidden transition hover:border-[var(--line-strong)]"
              >
                <div className="relative h-48 overflow-hidden">
                  {article.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={article.coverImage}
                      alt=""
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full opacity-80" style={{ background: "var(--grad-news)" }} />
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-[var(--faint)]">
                    {fmt(article.publishedAt ?? article.createdAt)}
                  </p>
                  <h2 className="mt-2 line-clamp-2 text-[17px] font-semibold leading-snug">
                    {article.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[var(--muted)]">
                    {article.summary}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-[var(--news)]">
                    Oku
                    <ArrowUpRight size={15} className="transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
