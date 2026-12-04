import Link from "next/link";
import { PlatformHeader } from "@/components/PlatformHeader";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function HaberlerPage() {
  const articles = await prisma.newsArticle.findMany({
    where: { published: true },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 40,
  });

  return (
    <div className="min-h-dvh">
      <PlatformHeader />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
          Gündem
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold md:text-5xl">
          EV Haberleri
        </h1>
        <p className="mt-3 max-w-xl text-[var(--muted)]">
          Elektrikli araçlar, şarj ağı ve mobilite dünyasından seçilmiş haberler.
        </p>

        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {articles.map((article) => (
            <Link
              key={article.id}
              href={`/haberler/${article.slug}`}
              className="overflow-hidden rounded-[1.5rem] border border-white/70 bg-white/80 shadow-[0_12px_40px_rgba(26,35,50,0.06)] transition hover:-translate-y-0.5"
            >
              {article.coverImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={article.coverImage}
                  alt=""
                  className="h-48 w-full object-cover"
                />
              ) : (
                <div className="h-48 bg-gradient-to-br from-[#0A6EFF] to-[#14B8A6]" />
              )}
              <div className="p-5">
                <p className="text-xs text-[var(--muted)]">
                  {(article.publishedAt ?? article.createdAt).toLocaleDateString(
                    "tr-TR",
                  )}
                </p>
                <h2 className="mt-2 font-[family-name:var(--font-display)] text-xl font-bold">
                  {article.title}
                </h2>
                <p className="mt-2 line-clamp-3 text-sm text-[var(--muted)]">
                  {article.summary}
                </p>
              </div>
            </Link>
          ))}
          {!articles.length ? (
            <p className="text-sm text-[var(--muted)]">
              Henüz yayınlanmış haber yok. Admin panelden ekleyebilirsiniz.
            </p>
          ) : null}
        </div>
      </main>
    </div>
  );
}
