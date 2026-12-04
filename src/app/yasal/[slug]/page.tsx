import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div className="min-h-dvh">
      <PlatformHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Link href="/" className="text-sm font-semibold text-[var(--accent)]">
          ← Ana sayfa
        </Link>
        <h1 className="mt-6 font-[family-name:var(--font-display)] text-4xl font-extrabold">
          {doc.title}
        </h1>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Son güncelleme: {doc.updatedAt}
        </p>
        <div className="mt-8 space-y-6">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">
                {section.heading}
              </h2>
              <p className="mt-2 text-[15px] leading-7 text-[var(--muted)]">
                {section.body}
              </p>
            </section>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-4 text-sm">
          {LEGAL_DOCS.map((d) => (
            <Link
              key={d.slug}
              href={`/yasal/${d.slug}`}
              className={
                d.slug === slug
                  ? "font-bold text-[var(--accent)]"
                  : "text-[var(--muted)] hover:text-[var(--ink)]"
              }
            >
              {d.title}
            </Link>
          ))}
        </div>
      </main>
    </div>
  );
}
