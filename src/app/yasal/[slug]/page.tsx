import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Shield } from "lucide-react";
import { PlatformHeader } from "@/components/PlatformHeader";
import { getLegalDoc, LEGAL_DOCS } from "@/lib/legal";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return LEGAL_DOCS.map((d) => ({ slug: d.slug }));
}

export default async function LegalPage({ params }: Props) {
  const { slug } = await params;
  const doc = getLegalDoc(slug);
  if (!doc) notFound();

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient" />
      <PlatformHeader />
      <main className="mx-auto grid max-w-5xl gap-10 px-5 pb-24 pt-8 md:grid-cols-[220px_1fr] md:px-6 md:pt-14">
        <aside className="md:sticky md:top-28 md:self-start">
          <Link href="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={15} />
            Ana sayfa
          </Link>
          <nav className="no-scrollbar mt-6 flex gap-2 overflow-x-auto md:flex-col md:gap-1">
            {LEGAL_DOCS.map((d) => {
              const active = d.slug === slug;
              return (
                <Link
                  key={d.slug}
                  href={`/yasal/${d.slug}`}
                  className={`shrink-0 rounded-xl px-3 py-2 text-sm transition ${
                    active
                      ? "bg-white/[0.08] font-semibold text-[var(--ink)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {d.title}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div>
          <span className="badge badge-blue">
            <Shield size={12} />
            Yasal
          </span>
          <h1 className="font-display mt-4 text-[36px] font-extrabold leading-[1.05] md:text-5xl">
            {doc.title}
          </h1>
          <p className="mt-3 text-sm text-[var(--faint)]">Son güncelleme: {doc.updatedAt}</p>
          <div className="mt-10 space-y-4">
            {doc.sections.map((section, i) => (
              <section key={section.heading} className="panel p-5 md:p-6">
                <h2 className="flex items-baseline gap-3 text-lg font-semibold">
                  <span className="num text-sm text-[var(--faint)]">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {section.heading}
                </h2>
                <p className="mt-2.5 text-[15px] leading-7 text-[var(--muted)]">
                  {section.body}
                </p>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
