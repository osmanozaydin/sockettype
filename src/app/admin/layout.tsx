import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin";

const NAV = [
  { href: "/admin", label: "Özet" },
  { href: "/admin/news", label: "Haberler" },
  { href: "/admin/reports", label: "Şikayetler" },
  { href: "/admin/social", label: "ST Sosyal" },
  { href: "/admin/users", label: "Kullanıcılar" },
  { href: "/admin/routes", label: "Rotalar" },
  { href: "/admin/brands", label: "Firmalar" },
  { href: "/admin/favorites", label: "Favoriler" },
  { href: "/admin/llm-logs", label: "LLM Logları" },
  { href: "/admin/settings", label: "Ayarlar" },
];

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdmin();
  if (!admin) {
    redirect("/");
  }

  return (
    <div className="min-h-screen bg-[#F3F6FB] text-[#1A2332]" style={{ colorScheme: "light" }}>
      <header className="border-b border-[#D5DEE8] bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0A6EFF]">
              SocketType
            </p>
            <h1 className="text-lg font-bold">Admin Panel</h1>
            <p className="text-xs text-[#5B6B7C]">{admin.email}</p>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm font-semibold hover:bg-[#F3F6FB]"
          >
            Haritaya dön
          </Link>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold text-[#5B6B7C] hover:bg-[#E5F0FF] hover:text-[#0654C7]"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
