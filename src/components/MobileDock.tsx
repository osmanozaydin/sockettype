"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  Map,
  Newspaper,
  Settings,
  Users,
} from "lucide-react";

const ITEMS = [
  { href: "/", label: "Ana", icon: House },
  { href: "/map", label: "Harita", icon: Map },
  { href: "/haberler", label: "Haberler", icon: Newspaper },
  { href: "/sosyal", label: "Sosyal", icon: Users },
  { href: "/ayarlar", label: "Ayarlar", icon: Settings },
] as const;

type Props = {
  hidden?: boolean;
};

/**
 * iOS uygulamasındaki yüzen cam navigasyonun web karşılığı.
 * Sadece mobil genişlikte görünür.
 */
export function MobileDock({ hidden = false }: Props) {
  const pathname = usePathname();
  const social = pathname.startsWith("/sosyal");

  if (hidden) return null;

  return (
    <nav
      aria-label="Ana gezinme"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[1500] flex justify-center px-6 md:hidden"
      style={{ paddingBottom: "max(14px, env(safe-area-inset-bottom))" }}
    >
      <div className="glass-strong pointer-events-auto flex w-full max-w-[400px] items-center justify-between rounded-[22px] p-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[16px] text-[10.5px] font-medium transition-colors duration-200 ${
                active ? "text-[var(--ink)]" : "text-[var(--faint)] active:scale-95"
              }`}
            >
              {active && (
                <span className="absolute inset-0 rounded-[16px] bg-[var(--surface)] shadow-[var(--shadow-sm),0_0_0_1px_var(--line-2)]" />
              )}
              <Icon
                size={21}
                strokeWidth={active ? 2 : 1.75}
                className="relative"
                style={active && social ? { color: "var(--pink)" } : undefined}
              />
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
