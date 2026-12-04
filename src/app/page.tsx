import Link from "next/link";
import { PlatformHeader } from "@/components/PlatformHeader";

const DESTINATIONS = [
  {
    href: "/map",
    eyebrow: "Şarj",
    title: "Harita & Rota",
    copy: "Türkiye genelinde istasyonları keşfet, akıllı rota planla, yolda kalma.",
    tone: "from-[#0A6EFF] to-[#00B3A4]",
  },
  {
    href: "/haberler",
    eyebrow: "Gündem",
    title: "EV Haberleri",
    copy: "Elektrikli araç dünyasından seçilmiş haberler ve sektör notları.",
    tone: "from-[#1A2332] to-[#35507A]",
  },
  {
    href: "/sosyal",
    eyebrow: "Topluluk",
    title: "ST Sosyal",
    copy: "Paylaş, takip et, hikaye at. SocketType içinde sosyal katman.",
    tone: "from-[#C2410C] to-[#EA580C]",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh">
      <PlatformHeader />
      <main className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-[#0A6EFF]/15 blur-3xl" />
          <div className="absolute right-0 top-40 h-80 w-80 rounded-full bg-[#00B3A4]/18 blur-3xl" />
          <div className="absolute bottom-0 left-1/3 h-64 w-64 rounded-full bg-[#F97316]/12 blur-3xl" />
        </div>

        <section className="relative mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-10 md:grid-cols-[1.1fr_0.9fr] md:items-end md:pt-16">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[var(--accent)]">
              SocketType Platform
            </p>
            <h1 className="mt-4 max-w-xl font-[family-name:var(--font-display)] text-5xl font-extrabold leading-[0.95] tracking-tight md:text-7xl">
              Şarj.
              <br />
              Haber.
              <br />
              Sosyal.
            </h1>
            <p className="mt-5 max-w-md text-base text-[var(--muted)] md:text-lg">
              Elektrikli yaşam için tek kapı. Haritaya dal, gündemi oku ya da ST
              Sosyal’de topluluğa karış.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/map"
                className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-lg shadow-[#0A6EFF]/25 hover:bg-[var(--accent-strong)]"
              >
                Haritayı aç
              </Link>
              <Link
                href="/sosyal"
                className="rounded-2xl border border-[var(--line)] bg-white/80 px-5 py-3 text-sm font-bold hover:bg-white"
              >
                ST Sosyal’e gir
              </Link>
            </div>
          </div>

          <div className="relative min-h-[280px] overflow-hidden rounded-[2rem] border border-white/50 bg-[linear-gradient(145deg,#0B1B33_0%,#0A6EFF_55%,#14B8A6_100%)] p-6 text-white shadow-[var(--map-shadow)]">
            <div className="absolute inset-0 opacity-30 [background-image:radial-gradient(circle_at_20%_20%,white_0,transparent_45%),radial-gradient(circle_at_80%_0%,#99F6E4_0,transparent_35%)]" />
            <div className="relative">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/70">
                Bugün nereye?
              </p>
              <p className="mt-6 font-[family-name:var(--font-display)] text-3xl font-bold leading-tight">
                Tek dokunuşla istediğin dünyaya geç.
              </p>
              <p className="mt-3 max-w-sm text-sm text-white/80">
                Web ve mobilde aynı yön: şarj haritası, EV haberleri ve sosyal
                akış.
              </p>
            </div>
          </div>
        </section>

        <section className="relative mx-auto grid max-w-6xl gap-4 px-4 pb-20 md:grid-cols-3">
          {DESTINATIONS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group relative overflow-hidden rounded-[1.75rem] border border-white/60 bg-white/75 p-5 shadow-[0_10px_40px_rgba(26,35,50,0.06)] transition hover:-translate-y-1 hover:shadow-[0_18px_50px_rgba(26,35,50,0.12)]"
            >
              <div
                className={`mb-8 h-1.5 w-16 rounded-full bg-gradient-to-r ${item.tone}`}
              />
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
                {item.eyebrow}
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-bold">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                {item.copy}
              </p>
              <span className="mt-6 inline-flex text-sm font-bold text-[var(--accent)] group-hover:underline">
                Gir →
              </span>
            </Link>
          ))}
        </section>

        <footer className="border-t border-[var(--line)]/70 bg-white/50">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-[var(--muted)]">
            <p>© {new Date().getFullYear()} SocketType</p>
            <div className="flex flex-wrap gap-4">
              <Link href="/yasal/kullanim-kosullari">Kullanım Koşulları</Link>
              <Link href="/yasal/gizlilik">Gizlilik</Link>
              <Link href="/yasal/cerez">Çerezler</Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
