import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BatteryCharging,
  MapPin,
  Navigation,
  Newspaper,
  Route,
  Search,
  Share2,
  Star,
  Users,
  Zap,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { PlatformHeader } from "@/components/PlatformHeader";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { RoutePlan } from "@/lib/types";

export const dynamic = "force-dynamic";

const MODULES = [
  {
    href: "/map",
    icon: MapPin,
    tone: "var(--c-blue)",
    title: "Harita ve rota",
    copy: "İstasyonları keşfet, menziline göre şarj duraklarını planla.",
    tag: "Harita",
  },
  {
    href: "/haberler",
    icon: Newspaper,
    tone: "var(--c-violet)",
    title: "EV haberleri",
    copy: "Elektrikli araç ve şarj dünyasından seçilmiş haberler.",
    tag: "Gündem",
  },
  {
    href: "/sosyal",
    icon: Users,
    tone: "var(--c-rose)",
    title: "ST Sosyal",
    copy: "Yolculuklarını paylaş, sürücüleri takip et, hikâye at.",
    tag: "Topluluk",
  },
];

const FEATURES = [
  {
    icon: Navigation,
    tone: "var(--c-blue)",
    title: "Akıllı rota",
    copy: "WLTP menziline göre şarj durakları otomatik seçilir.",
  },
  {
    icon: Star,
    tone: "var(--c-amber)",
    title: "Favori firmalar",
    copy: "Sevdiğin operatörler öncelikli, gerekirse diğerleri.",
  },
  {
    icon: BatteryCharging,
    tone: "var(--ok)",
    title: "Canlı müsaitlik",
    copy: "Soket durumu, güç ve ödeme seçenekleri tek bakışta.",
  },
  {
    icon: Share2,
    tone: "var(--c-teal)",
    title: "Araca gönder",
    copy: "Rotayı Tesla’na ya da harita uygulamana paylaş.",
  },
];

async function latestNews() {
  try {
    return await prisma.newsArticle.findMany({
      where: { published: true },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        publishedAt: true,
        createdAt: true,
      },
    });
  } catch {
    return [];
  }
}

const PLAN_STEPS = [
  { tone: "var(--ink)", label: "Başlangıç ve varış", meta: "Adres, şehir ya da mevcut konumun" },
  { tone: "var(--c-blue)", label: "Aracın ve şarj seviyen", meta: "WLTP menziline göre hesaplanır" },
  { tone: "var(--ok)", label: "Duraklar otomatik", meta: "Favori firmaların öncelikli seçilir" },
];

async function lastSavedRoute() {
  try {
    const session = await getSessionUser();
    if (!session) return null;
    const route = await prisma.savedRoute.findFirst({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
    });
    if (!route) return null;
    let plan: Partial<RoutePlan> = {};
    try {
      plan = JSON.parse(route.planJson) as Partial<RoutePlan>;
    } catch {
      plan = {};
    }
    return {
      origin: route.originLabel,
      destination: route.destinationLabel,
      createdAt: route.createdAt,
      distanceKm: plan.totalDistanceKm ?? null,
      durationSec: plan.durationSec ?? null,
      startSoc: plan.startSoc ?? null,
      arrivalSoc: plan.estimatedArrivalSoc ?? null,
      stops: plan.stops ?? [],
    };
  } catch {
    return null;
  }
}

function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  return h > 0 ? `${h}s ${m}dk` : `${m}dk`;
}

async function platformStats() {
  try {
    const [brands, routes, posts, news] = await Promise.all([
      prisma.chargingBrand.count(),
      prisma.savedRoute.count(),
      prisma.post.count(),
      prisma.newsArticle.count({ where: { published: true } }),
    ]);
    return { brands, routes, posts, news };
  } catch {
    return null;
  }
}

function fmt(n: number) {
  return new Intl.NumberFormat("tr-TR").format(n);
}

export default async function HomePage() {
  const [news, stats, lastRoute] = await Promise.all([
    latestNews(),
    platformStats(),
    lastSavedRoute(),
  ]);

  const kpis = [
    { label: "Şarj firması", value: stats?.brands, hint: "haritada" },
    { label: "Planlanan rota", value: stats?.routes, hint: "kayıtlı" },
    { label: "Paylaşım", value: stats?.posts, hint: "ST Sosyal" },
    { label: "Haber", value: stats?.news, hint: "yayında" },
  ].filter((k) => (k.value ?? 0) > 0);

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />

      <main className="mx-auto max-w-6xl px-4 md:px-6">
        {/* ── Hero ── */}
        <section className="hero mt-4 md:mt-6">
          <div className="grid-lines" />
          <div className="relative grid gap-8 p-6 md:grid-cols-[1.15fr_1fr] md:p-10">
            <div className="animate-rise">
              <span className="badge badge-teal">
                <span className="dot dot-live" />
                Canlı istasyon verisi
              </span>
              <h1 className="font-display mt-5 text-[34px] leading-[1.05] md:text-[48px]">
                Elektrikli yolculuğun
                <br />
                <span className="text-[var(--faint)]">tek kontrol paneli.</span>
              </h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[var(--muted)]">
                Şarj istasyonlarını bul, aracının menziline göre rota çiz, EV
                gündemini ve topluluğu tek yerden takip et.
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Link href="/map?plan=1" className="btn btn-white btn-lg">
                  <Route size={16} />
                  Rota planla
                </Link>
                <Link href="/map" className="btn btn-ghost btn-lg">
                  İstasyonları gör
                  <ArrowRight size={15} />
                </Link>
              </div>
            </div>

            {/* Rota kartı: kullanıcının son kayıtlı rotası, yoksa planlayıcı girişi */}
            {lastRoute ? (
              <Link
                href="/map?routes=1"
                className="group relative self-center rounded-[var(--radius-lg)] border border-[var(--line-2)] bg-[var(--surface)] shadow-[var(--shadow-md)] transition hover:border-[var(--line-3)]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
                  <span className="eyebrow">Son rotan</span>
                  <span className="mono text-[11px] text-[var(--faint)]">
                    {lastRoute.createdAt.toLocaleDateString("tr-TR", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>
                </div>
                <div className="px-4 py-3">
                  <RouteStep
                    tone="var(--ink)"
                    label={lastRoute.origin}
                    meta={lastRoute.startSoc != null ? `Başlangıç · %${lastRoute.startSoc}` : "Başlangıç"}
                  />
                  {lastRoute.stops.slice(0, 2).map((stop) => (
                    <RouteStep
                      key={stop.stationId}
                      tone="var(--c-blue)"
                      label={stop.title}
                      meta={`${stop.brand} · %${Math.round(stop.arriveSoc)} → %${Math.round(stop.departSoc)}`}
                      icon
                    />
                  ))}
                  {lastRoute.stops.length > 2 ? (
                    <p className="pb-3 pl-[31px] text-[12px] text-[var(--faint)]">
                      +{lastRoute.stops.length - 2} durak daha
                    </p>
                  ) : null}
                  <RouteStep
                    tone="var(--ok)"
                    label={lastRoute.destination}
                    meta={
                      lastRoute.arrivalSoc != null
                        ? `Varış · %${Math.round(lastRoute.arrivalSoc)}`
                        : "Varış"
                    }
                    last
                  />
                </div>
                {lastRoute.distanceKm != null ? (
                  <div className="grid grid-cols-3 border-t border-[var(--line)] text-center">
                    {[
                      [fmt(Math.round(lastRoute.distanceKm)), "km"],
                      [formatDuration(lastRoute.durationSec ?? 0), "süre"],
                      [String(lastRoute.stops.length), "durak"],
                    ].map(([v, l]) => (
                      <div key={l} className="border-r border-[var(--line)] py-3 last:border-r-0">
                        <div className="text-[15px] font-semibold tabular-nums tracking-tight">
                          {v}
                        </div>
                        <div className="eyebrow mt-0.5">{l}</div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </Link>
            ) : (
              <div className="relative self-center rounded-[var(--radius-lg)] border border-[var(--line-2)] bg-[var(--surface)] shadow-[var(--shadow-md)]">
                <Link
                  href="/map?plan=1"
                  className="flex items-center gap-2 border-b border-[var(--line)] px-4 py-3 transition hover:bg-[var(--surface-hover)]"
                >
                  <Search size={15} className="text-[var(--faint)]" />
                  <span className="flex-1 text-[13.5px] text-[var(--faint)]">
                    Nereye gidiyorsun?
                  </span>
                  <span className="kbd">↵</span>
                </Link>
                <div className="px-4 py-3">
                  {PLAN_STEPS.map((step, i) => (
                    <RouteStep
                      key={step.label}
                      tone={step.tone}
                      label={step.label}
                      meta={step.meta}
                      icon={i === 1}
                      last={i === PLAN_STEPS.length - 1}
                    />
                  ))}
                </div>
                <div className="border-t border-[var(--line)] p-3">
                  <Link href="/map?plan=1" className="btn btn-white w-full">
                    <Route size={15} />
                    Rota planlamaya başla
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ── KPI ── */}
        {kpis.length >= 2 && (
          <section
            className={`kpis mt-4 grid-cols-2 ${
              kpis.length === 4 ? "md:grid-cols-4" : kpis.length === 3 ? "md:grid-cols-3" : ""
            }`}
          >
            {kpis.map((k) => (
              <div key={k.label} className="kpi">
                <div className="eyebrow">{k.label}</div>
                <div className="kpi-value mt-2">{fmt(k.value ?? 0)}</div>
                <div className="mt-1 text-[12px] text-[var(--faint)]">{k.hint}</div>
              </div>
            ))}
          </section>
        )}

        {/* ── Modüller + haberler ── */}
        <section className="mt-4 grid gap-4 lg:grid-cols-[1fr_1fr]">
          <div className="panel overflow-hidden">
            <div className="card-head">
              <h3>Modüller</h3>
              <span className="eyebrow">03</span>
            </div>
            {MODULES.map(({ href, icon: Icon, tone, title, copy, tag }) => (
              <Link key={title} href={href} className="flow-row group">
                <span className="tile" style={{ ["--tone" as string]: tone }}>
                  <Icon size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="text-[14px] font-medium">{title}</span>
                    <span className="eyebrow hidden sm:inline">{tag}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-[var(--muted)]">
                    {copy}
                  </span>
                </span>
                <ArrowUpRight
                  size={16}
                  className="text-[var(--faint)] transition group-hover:text-[var(--ink)]"
                />
              </Link>
            ))}
          </div>

          <div className="panel overflow-hidden">
            <div className="card-head">
              <h3>Son haberler</h3>
              <Link
                href="/haberler"
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--muted)] hover:text-[var(--ink)]"
              >
                Tümü
                <ArrowRight size={14} />
              </Link>
            </div>
            {news.length === 0 ? (
              <div className="px-5 py-10 text-center text-[13px] text-[var(--faint)]">
                Henüz haber yok.
              </div>
            ) : (
              news.map((a) => (
                <Link key={a.id} href={`/haberler/${a.slug}`} className="flow-row group">
                  <span className="mono w-14 shrink-0 text-[11px] uppercase tabular-nums text-[var(--faint)]">
                    {(a.publishedAt ?? a.createdAt).toLocaleDateString("tr-TR", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium group-hover:text-[var(--accent)]">
                    {a.title}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* ── Özellikler ── */}
        <section className="mt-12">
          <p className="eyebrow">Neler yapabilirsin</p>
          <h2 className="font-display mt-2 text-[24px] leading-tight md:text-[28px]">
            Yola çıkmadan önce her şey hazır.
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, tone, title, copy }) => (
              <div key={title} className="panel p-4">
                <span className="tile" style={{ ["--tone" as string]: tone }}>
                  <Icon size={16} />
                </span>
                <h3 className="mt-4 text-[14px] font-semibold tracking-tight">{title}</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
                  {copy}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Alt bilgi ── */}
        <footer className="mt-14 border-t border-[var(--line)]">
          <div className="flex flex-col gap-5 py-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3">
              <BrandMark size="sm" />
              <span className="mono text-[11px] text-[var(--faint)]">
                © {new Date().getFullYear()}
              </span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-[var(--muted)]">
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

function RouteStep({
  tone,
  label,
  meta,
  icon,
  last,
}: {
  tone: string;
  label: string;
  meta: string;
  icon?: boolean;
  last?: boolean;
}) {
  return (
    <div className="relative flex gap-3 pb-3 last:pb-0">
      {!last && (
        <span className="absolute left-[9px] top-5 h-[calc(100%-12px)] w-px bg-[var(--line-2)]" />
      )}
      <span
        className="relative mt-0.5 grid h-[19px] w-[19px] shrink-0 place-items-center rounded-full border"
        style={{
          borderColor: `color-mix(in srgb, ${tone} 35%, transparent)`,
          background: `color-mix(in srgb, ${tone} 12%, transparent)`,
          color: tone,
        }}
      >
        {icon ? <Zap size={10} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      </span>
      <div className="min-w-0">
        <div className="text-[13.5px] font-medium leading-tight">{label}</div>
        <div className="mt-0.5 text-[12px] text-[var(--faint)]">{meta}</div>
      </div>
    </div>
  );
}
