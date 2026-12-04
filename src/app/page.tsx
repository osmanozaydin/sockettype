import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  Map as MapIcon,
  Navigation,
  Newspaper,
  Share2,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { PlatformHeader } from "@/components/PlatformHeader";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: Navigation,
    title: "Akıllı rota",
    copy: "Aracının WLTP menziline göre şarj duraklarını otomatik planlar.",
  },
  {
    icon: Star,
    title: "Favori firmalar",
    copy: "Sevdiğin operatörler öncelikli; gerekirse diğerlerine geçer.",
  },
  {
    icon: BatteryCharging,
    title: "Canlı müsaitlik",
    copy: "Soket durumu, güç ve ödeme seçenekleri tek bakışta.",
  },
  {
    icon: Share2,
    title: "Tesla’ya gönder",
    copy: "Rotayı tek dokunuşla araca ya da harita uygulamana paylaş.",
  },
];

async function latestNews() {
  try {
    return await prisma.newsArticle.findMany({
      where: { published: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 3,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        coverImage: true,
        publishedAt: true,
        createdAt: true,
      },
    });
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const news = await latestNews();

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient" />
      <PlatformHeader
        mobileAction={
          <Link href="/map" className="btn btn-primary btn-sm">
            <MapIcon size={15} strokeWidth={2.4} />
            Harita
          </Link>
        }
      />

      <main className="relative">
        <div className="grid-lines pointer-events-none absolute inset-x-0 top-0 h-[720px]" />

        {/* ── HERO ── */}
        <section className="relative mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-10 md:grid-cols-[1.15fr_0.85fr] md:items-center md:px-6 md:pb-24 md:pt-20">
          <div className="stagger">
            <span className="badge badge-teal">
              <span className="dot pulse-live" />
              Türkiye geneli şarj ağı
            </span>
            <h1 className="font-display mt-6 text-[44px] font-extrabold leading-[0.95] sm:text-6xl md:text-[80px]">
              Şarjı bul.
              <br />
              Rotayı çiz.
              <br />
              <span className="text-grad">Yolda kal.</span>
            </h1>
            <p className="mt-6 max-w-md text-[16px] leading-relaxed text-[var(--muted)] md:text-lg">
              Elektrikli yaşam için tek uygulama. İstasyonları keşfet, menziline
              göre rota planla, gündemi takip et ve toplulukla paylaş.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/map" className="btn btn-primary btn-lg">
                Haritayı aç
                <ArrowRight size={18} strokeWidth={2.4} />
              </Link>
              <Link href="/sosyal" className="btn btn-ghost btn-lg">
                ST Sosyal
              </Link>
            </div>
          </div>

          {/* Örnek rota kartı */}
          <div className="relative mx-auto w-full max-w-[400px] md:mx-0 md:justify-self-end">
            <div className="absolute -inset-8 rounded-[48px] bg-[radial-gradient(circle_at_30%_20%,rgba(61,139,255,0.35),transparent_60%),radial-gradient(circle_at_80%_90%,rgba(31,216,176,0.28),transparent_55%)] blur-2xl" />
            <div className="glass-strong ring-grad animate-float relative rounded-[30px] p-5">
              <div className="flex items-center justify-between">
                <span className="eyebrow">Örnek rota</span>
                <span className="badge badge-muted num">452 km</span>
              </div>
              <p className="font-display mt-3 text-[26px] font-bold leading-tight">
                İstanbul <span className="text-[var(--faint)]">→</span> Ankara
              </p>

              <div className="mt-5 space-y-0">
                {[
                  { label: "Başlangıç", meta: "%85", tone: "start" },
                  { label: "1. şarj durağı", meta: "%22 → %80", tone: "stop" },
                  { label: "Varış", meta: "%31", tone: "end" },
                ].map((row, i, arr) => (
                  <div key={row.label} className="relative flex gap-3 pb-4 last:pb-0">
                    {i < arr.length - 1 && (
                      <span className="absolute left-[13px] top-7 h-[calc(100%-20px)] w-[2px] rounded-full bg-gradient-to-b from-[#3d8bff] to-[#1fd8b0] opacity-60" />
                    )}
                    <span
                      className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-[10px] text-[11px] font-bold ${
                        row.tone === "stop"
                          ? "bg-[var(--grad)] text-[#041021]"
                          : row.tone === "end"
                            ? "bg-[var(--teal)] text-[#041021]"
                            : "bg-white text-[#041021]"
                      }`}
                      style={row.tone === "stop" ? { background: "var(--grad)" } : undefined}
                    >
                      {row.tone === "stop" ? <Zap size={14} strokeWidth={2.6} /> : row.tone === "end" ? "B" : "A"}
                    </span>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-3 pt-0.5">
                      <span className="text-sm font-medium text-[var(--ink-2)]">
                        {row.label}
                      </span>
                      <span className="num text-sm text-[var(--ink)]">{row.meta}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-2xl bg-white/[0.04] p-3.5">
                <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                  <span>Batarya</span>
                  <span className="num text-[var(--teal)]">%80 hedef</span>
                </div>
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full w-[80%] rounded-full"
                    style={{ background: "var(--grad)" }}
                  />
                </div>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  ["Süre", "4s 52dk"],
                  ["Durak", "1"],
                  ["Menzil", "410 km"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-white/[0.03] px-2 py-2.5">
                    <p className="text-[10.5px] text-[var(--faint)]">{k}</p>
                    <p className="num mt-0.5 text-[13px] text-[var(--ink)]">{v}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── BENTO ── */}
        <section className="relative mx-auto max-w-6xl px-5 pb-20 md:px-6">
          <div className="grid gap-4 md:grid-cols-6 md:grid-rows-[auto_auto]">
            <Link
              href="/map"
              className="group panel relative overflow-hidden p-6 md:col-span-4 md:row-span-2 md:min-h-[380px] md:p-8"
            >
              <div className="absolute inset-0 opacity-70 transition duration-500 group-hover:opacity-100">
                <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#3d8bff]/25 blur-3xl" />
                <div className="absolute -bottom-24 left-10 h-72 w-72 rounded-full bg-[#1fd8b0]/20 blur-3xl" />
                <svg
                  className="absolute inset-0 h-full w-full opacity-60"
                  viewBox="0 0 600 380"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                >
                  <path
                    d="M40 330 C 160 300, 170 180, 290 190 S 430 90, 560 60"
                    stroke="url(#g1)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray="2 12"
                  />
                  <circle cx="290" cy="190" r="9" fill="#1fd8b0" />
                  <circle cx="290" cy="190" r="20" stroke="#1fd8b0" strokeOpacity="0.35" strokeWidth="2" />
                  <circle cx="40" cy="330" r="7" fill="#fff" />
                  <circle cx="560" cy="60" r="7" fill="#3d8bff" />
                  <defs>
                    <linearGradient id="g1" x1="0" y1="0" x2="600" y2="0">
                      <stop stopColor="#3d8bff" />
                      <stop offset="1" stopColor="#1fd8b0" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <div className="relative flex h-full flex-col">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.07] text-[#7fd9ff]">
                  <MapIcon size={22} />
                </span>
                <div className="mt-auto pt-24 md:pt-0">
                  <p className="eyebrow">Şarj</p>
                  <h2 className="font-display mt-2 text-3xl font-bold md:text-5xl">
                    Harita & Rota
                  </h2>
                  <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-[var(--muted)]">
                    Türkiye genelinde istasyonları keşfet, akıllı rota planla,
                    sürüş modunda yolda kal.
                  </p>
                  <span className="btn btn-white btn-sm mt-6 w-fit">
                    Haritaya gir
                    <ArrowUpRight size={15} strokeWidth={2.4} />
                  </span>
                </div>
              </div>
            </Link>

            <Link
              href="/haberler"
              className="group panel relative overflow-hidden p-6 md:col-span-2"
            >
              <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#8b7bff]/25 blur-3xl transition group-hover:bg-[#8b7bff]/35" />
              <div className="relative">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.07] text-[#b3a9ff]">
                  <Newspaper size={20} />
                </span>
                <p className="eyebrow mt-10">Gündem</p>
                <h2 className="font-display mt-1.5 text-2xl font-bold">EV Haberleri</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Elektrikli araç ve şarj dünyasından seçilmiş haberler.
                </p>
              </div>
              <ArrowUpRight
                size={20}
                className="absolute right-5 top-6 text-[var(--faint)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--ink)]"
              />
            </Link>

            <Link
              href="/sosyal"
              className="group panel relative overflow-hidden p-6 md:col-span-2"
            >
              <div className="absolute -bottom-14 -right-10 h-48 w-48 rounded-full bg-[#ff5c93]/25 blur-3xl transition group-hover:bg-[#ff5c93]/35" />
              <div className="relative">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/[0.07] text-[#ff8fb4]">
                  <Sparkles size={20} />
                </span>
                <p className="eyebrow mt-10">Topluluk</p>
                <h2 className="font-display mt-1.5 text-2xl font-bold">ST Sosyal</h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Paylaş, takip et, 24 saatlik hikayeler at.
                </p>
              </div>
              <ArrowUpRight
                size={20}
                className="absolute right-5 top-6 text-[var(--faint)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--ink)]"
              />
            </Link>
          </div>
        </section>

        {/* ── FEATURES ── */}
        <section className="relative mx-auto max-w-6xl px-5 pb-20 md:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display max-w-md text-3xl font-bold leading-tight md:text-4xl">
              Yola çıkmadan önce
              <br />
              <span className="text-[var(--muted)]">bilmen gereken her şey.</span>
            </h2>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, copy }) => (
              <div key={title} className="panel p-5">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--accent-soft)] text-[#8db8ff]">
                  <Icon size={19} />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">{copy}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── NEWS ── */}
        {news.length > 0 && (
          <section className="relative mx-auto max-w-6xl px-5 pb-20 md:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Gündemden</p>
                <h2 className="font-display mt-2 text-3xl font-bold">Son haberler</h2>
              </div>
              <Link href="/haberler" className="btn btn-ghost btn-sm">
                Tümü
                <ArrowRight size={15} />
              </Link>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {news.map((a) => (
                <Link
                  key={a.id}
                  href={`/haberler/${a.slug}`}
                  className="group panel overflow-hidden"
                >
                  <div className="relative h-40 overflow-hidden">
                    {a.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={a.coverImage}
                        alt=""
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="h-full w-full" style={{ background: "var(--grad-news)" }} />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] to-transparent" />
                  </div>
                  <div className="p-5 pt-2">
                    <p className="num text-xs text-[var(--faint)]">
                      {(a.publishedAt ?? a.createdAt).toLocaleDateString("tr-TR")}
                    </p>
                    <h3 className="mt-1.5 line-clamp-2 text-[16px] font-semibold leading-snug">
                      {a.title}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* ── FOOTER ── */}
        <footer className="border-t border-[var(--line)]">
          <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between md:px-6">
            <div>
              <BrandMark size="sm" />
              <p className="mt-2 text-sm text-[var(--faint)]">
                © {new Date().getFullYear()} SocketType
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-[var(--muted)]">
              <Link href="/yasal/kullanim-kosullari" className="hover:text-[var(--ink)]">
                Kullanım Koşulları
              </Link>
              <Link href="/yasal/gizlilik" className="hover:text-[var(--ink)]">
                Gizlilik
              </Link>
              <Link href="/yasal/cerez" className="hover:text-[var(--ink)]">
                Çerezler
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
