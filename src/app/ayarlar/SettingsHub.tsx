"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  BatteryCharging,
  Bell,
  Bookmark,
  ChevronRight,
  EyeOff,
  FileText,
  LogIn,
  LogOut,
  Newspaper,
  Send,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  User,
  Users,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import { SettingsPanel, type SettingsTab } from "@/components/SettingsPanel";
import { Avatar } from "@/components/ui/Avatar";
import type { AuthUser } from "@/lib/types";

type Item = {
  label: string;
  sub: string;
  icon: React.ComponentType<{ size?: number }>;
  tone: string;
} & ({ href: string } | { tab: SettingsTab });

const ACCOUNT: Item[] = [
  { label: "Profil", sub: "Fotoğraf, kullanıcı adı, biyografi, şifre", icon: User, tone: "var(--accent)", tab: "profile" },
  { label: "Araçlarım", sub: "Ekle, sil, yönet", icon: BatteryCharging, tone: "var(--teal)", tab: "vehicles" },
  { label: "Rota varsayılanları", sub: "Varış ve istasyon şarj hedefleri", icon: SlidersHorizontal, tone: "var(--amber)", tab: "route" },
  { label: "Favori şarj firmaları", sub: "Haritada öncelikli markalar", icon: Star, tone: "var(--pink)", tab: "brands" },
];

const SOCIAL: Item[] = [
  { label: "Bildirimler", sub: "Beğeni, yorum, takip istekleri", icon: Bell, tone: "var(--pink)", href: "/sosyal/bildirimler" },
  { label: "Mesajlar", sub: "Uçtan uca şifreli sohbet ve aramalar", icon: Send, tone: "var(--teal)", href: "/sosyal/mesajlar" },
  { label: "Kaydedilenler", sub: "Kaydettiğin gönderiler", icon: Bookmark, tone: "var(--accent)", href: "/sosyal/kaydedilenler" },
  { label: "Gizlilik ve güvenlik", sub: "Gizli hesap, takip istekleri, engellenenler", icon: EyeOff, tone: "var(--c-violet)", tab: "profile" },
];

const PLATFORM: Item[] = [
  { label: "EV Haberleri", sub: "Platform gündemi", icon: Newspaper, tone: "var(--news)", href: "/haberler" },
  { label: "Kullanım koşulları", sub: "Sözleşmeler ve politikalar", icon: FileText, tone: "var(--faint)", href: "/yasal/kullanim-kosullari" },
  { label: "Gizlilik politikası", sub: "Veri işleme bilgilendirmesi", icon: Shield, tone: "var(--faint)", href: "/yasal/gizlilik" },
];

/** Mobil alt navigasyondaki "Ayarlar" sekmesi: uygulamadaki ayarlar ekranının web karşılığı. */
export function SettingsHub() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);
  const [tab, setTab] = useState<SettingsTab | null>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const load = useCallback(async () => {
    const d = await fetch("/api/auth/me")
      .then((r) => r.json())
      .catch(() => ({ user: null }));
    setUser(d.user ?? null);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- oturum bilgisi açılışta bir kez çekilir
    void load();
  }, [load]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.refresh();
  }

  const isAdmin = user?.role === "ADMIN";

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-xl px-4 pb-28 pt-6 md:pt-10">
        <p className="eyebrow">Hesap</p>
        <h1 className="font-display mt-1 text-[30px] font-semibold tracking-tight">Ayarlar</h1>

        {user === undefined ? (
          <div className="skeleton mt-5 h-[92px] rounded-[14px]" />
        ) : user ? (
          <section className="panel mt-5 overflow-hidden">
            <button
              type="button"
              onClick={() => setTab("profile")}
              className="flex w-full items-center gap-3.5 p-4 text-left transition hover:bg-[var(--surface-hover)]"
            >
              <Avatar name={user.name || user.email} src={user.avatarUrl ?? null} size={54} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">{user.name}</span>
                <span className="block truncate text-[13px] text-[var(--muted)]">
                  {user.username ? `@${user.username} · ` : ""}
                  {user.email}
                </span>
              </span>
              <ChevronRight size={17} className="text-[var(--faint)]" />
            </button>
            {user.username ? (
              <Link
                href={`/sosyal/u/${user.username}`}
                className="flex items-center gap-2 border-t border-[var(--line)] px-4 py-3 text-sm font-medium transition hover:bg-[var(--surface-hover)]"
              >
                <Users size={15} className="text-[var(--pink)]" />
                <span className="flex-1">ST Sosyal profilimi gör</span>
                <ChevronRight size={16} className="text-[var(--faint)]" />
              </Link>
            ) : null}
          </section>
        ) : (
          <section className="panel mt-5 p-5">
            <p className="text-[18px] font-semibold">Rotaların seni bekliyor</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Giriş yaparak araçlarını, favorilerini, rotalarını ve sosyal hesabını yönet.
            </p>
            <button type="button" onClick={() => setAuthOpen(true)} className="btn btn-primary mt-4">
              <LogIn size={16} />
              Giriş yap
            </button>
          </section>
        )}

        {user ? (
          <>
            {isAdmin ? (
              <>
                <p className="eyebrow mb-2 ml-1 mt-6">Yönetim</p>
                <Group
                  items={[
                    {
                      label: "Admin paneli",
                      sub: "Haberler, şikayetler, kullanıcılar, ayarlar",
                      icon: ShieldCheck,
                      tone: "var(--danger)",
                      href: "/admin",
                    },
                  ]}
                  onTab={setTab}
                />
              </>
            ) : null}
            <p className="eyebrow mb-2 ml-1 mt-6">Hesabım</p>
            <Group items={ACCOUNT} onTab={setTab} />
            <p className="eyebrow mb-2 ml-1 mt-6">Sosyal ve güvenlik</p>
            <Group items={SOCIAL} onTab={setTab} />
          </>
        ) : null}

        <p className="eyebrow mb-2 ml-1 mt-6">Platform</p>
        <Group items={PLATFORM} onTab={setTab} />

        {user ? (
          <button
            type="button"
            onClick={() => void logout()}
            className="btn btn-ghost mt-6 w-full text-[var(--danger)]"
          >
            <LogOut size={16} />
            Çıkış yap
          </button>
        ) : null}
      </main>

      {user && tab ? (
        <SettingsPanel
          open
          user={user}
          initialTab={tab}
          onClose={() => setTab(null)}
          onUserUpdated={(next) => setUser(next)}
        />
      ) : null}

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={() => void load()} />
    </div>
  );
}

function Group({ items, onTab }: { items: Item[]; onTab: (t: SettingsTab) => void }) {
  return (
    <ul className="panel overflow-hidden">
      {items.map((item) => {
        const Icon = item.icon;
        const inner = (
          <>
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border"
              style={{
                color: item.tone,
                background: `color-mix(in srgb, ${item.tone} 11%, transparent)`,
                borderColor: `color-mix(in srgb, ${item.tone} 20%, transparent)`,
              }}
            >
              <Icon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14.5px] font-semibold">{item.label}</span>
              <span className="block truncate text-[12.5px] text-[var(--muted)]">{item.sub}</span>
            </span>
            <ChevronRight size={17} className="text-[var(--faint)]" />
          </>
        );
        const cls =
          "flex w-full items-center gap-3 px-3.5 py-3 text-left transition hover:bg-[var(--surface-hover)]";
        return (
          <li key={item.label} className="border-t border-[var(--line)] first:border-t-0">
            {"href" in item ? (
              <Link href={item.href} className={cls}>
                {inner}
              </Link>
            ) : (
              <button type="button" onClick={() => onTab(item.tab)} className={cls}>
                {inner}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
