"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bot,
  Flag,
  Heart,
  LayoutGrid,
  Newspaper,
  Route,
  Settings,
  Store,
  Users,
} from "lucide-react";

export const ADMIN_NAV = [
  { href: "/admin", label: "Özet", icon: LayoutGrid },
  { href: "/admin/news", label: "Haberler", icon: Newspaper },
  { href: "/admin/reports", label: "Şikayetler", icon: Flag },
  { href: "/admin/social", label: "ST Sosyal", icon: BarChart3 },
  { href: "/admin/users", label: "Kullanıcılar", icon: Users },
  { href: "/admin/routes", label: "Rotalar", icon: Route },
  { href: "/admin/brands", label: "Firmalar", icon: Store },
  { href: "/admin/favorites", label: "Favoriler", icon: Heart },
  { href: "/admin/llm-logs", label: "LLM Logları", icon: Bot },
  { href: "/admin/settings", label: "Ayarlar", icon: Settings },
] as const;

/** Admin bölümleri: masaüstünde yan menü, mobilde yatay kaydırılan sekme şeridi. */
export function AdminNav({ variant }: { variant: "side" | "strip" }) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  if (variant === "strip") {
    return (
      <nav aria-label="Admin bölümleri" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-3 lg:hidden">
        {ADMIN_NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={isActive(href) ? "page" : undefined}
            className={`chip shrink-0 ${
              isActive(href) ? "!border-[var(--ink)] !bg-[var(--ink)] !text-[var(--bg)]" : ""
            }`}
          >
            <Icon size={14} />
            {label}
          </Link>
        ))}
      </nav>
    );
  }

  return (
    <nav aria-label="Admin bölümleri" className="sticky top-20 hidden w-52 shrink-0 self-start lg:block">
      <p className="eyebrow mb-2 px-2.5">Yönetim</p>
      <ul className="space-y-0.5">
        {ADMIN_NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-[var(--radius-sm)] px-2.5 text-[13.5px] font-medium transition ${
                  active
                    ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-sm),0_0_0_1px_var(--line)]"
                    : "text-[var(--ink-2)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)]"
                }`}
              >
                <Icon size={16} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
