"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Map, Newspaper, Sparkles } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Ana", icon: House },
  { href: "/map", label: "Harita", icon: Map },
  { href: "/haberler", label: "Haberler", icon: Newspaper },
  { href: "/sosyal", label: "Sosyal", icon: Sparkles },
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
      <div className="glass-strong pointer-events-auto flex w-full max-w-[340px] items-center justify-between rounded-[26px] p-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`relative flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[20px] text-[10.5px] font-semibold transition-all duration-300 ${
                active ? "text-[var(--ink)]" : "text-[var(--muted)] active:scale-95"
              }`}
            >
              {active && (
                <span
                  className="absolute inset-0 rounded-[20px]"
                  style={{
                    background: social
                      ? "linear-gradient(140deg, rgba(255,92,147,0.24), rgba(255,159,90,0.12))"
                      : "linear-gradient(140deg, rgba(61,139,255,0.26), rgba(31,216,176,0.12))",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)",
                  }}
                />
              )}
              <Icon
                size={21}
                strokeWidth={active ? 2.3 : 1.8}
                className="relative"
                style={
                  active
                    ? { color: social ? "#ff8fb4" : "#7fd9ff" }
                    : undefined
                }
              />
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
