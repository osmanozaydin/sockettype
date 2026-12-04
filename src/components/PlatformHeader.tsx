"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { MobileDock } from "@/components/MobileDock";

const LINKS = [
  { href: "/", label: "Ana Sayfa" },
  { href: "/map", label: "Harita" },
  { href: "/haberler", label: "Haberler" },
  { href: "/sosyal", label: "ST Sosyal" },
];

type Props = {
  /** Mobilde sağ üstte gösterilecek eylem */
  mobileAction?: ReactNode;
};

export function PlatformHeader({ mobileAction }: Props) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 top-safe px-3 md:px-6 md:pt-4">
        <div className="glass mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 rounded-[20px] pl-3 pr-2 md:h-16 md:pl-4">
          <Link href="/" className="shrink-0" aria-label="SocketType ana sayfa">
            <BrandMark size="sm" />
          </Link>

          <nav className="hidden items-center gap-1 rounded-2xl bg-white/[0.03] p-1 md:flex">
            {LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative rounded-xl px-4 py-2 text-[13.5px] font-medium transition ${
                    active
                      ? "bg-white/[0.09] text-[var(--ink)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute inset-x-4 -bottom-[5px] h-[2px] rounded-full" style={{ background: "var(--grad)" }} />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="md:hidden">{mobileAction}</div>
            <Link href="/map" className="btn btn-primary btn-sm hidden md:inline-flex">
              Haritayı aç
              <ArrowUpRight size={16} strokeWidth={2.4} />
            </Link>
          </div>
        </div>
      </header>
      <MobileDock />
    </>
  );
}
