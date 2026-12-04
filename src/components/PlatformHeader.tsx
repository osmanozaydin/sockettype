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
      <header className="sticky top-0 z-40 top-safe border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 md:px-6">
          <Link href="/" className="shrink-0" aria-label="SocketType ana sayfa">
            <BrandMark size="sm" />
          </Link>

          <nav className="seg hidden md:inline-flex">
            {LINKS.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative flex h-7 items-center rounded-[6px] px-3 text-[13px] font-medium transition ${
                    active
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-sm),0_0_0_1px_var(--line)]"
                      : "text-[var(--faint)] hover:text-[var(--ink)]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <div className="md:hidden">{mobileAction}</div>
            <Link href="/map" className="btn btn-white btn-sm hidden md:inline-flex">
              Haritayı aç
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </header>
      <MobileDock />
    </>
  );
}
