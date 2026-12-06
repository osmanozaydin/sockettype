import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/lib/admin";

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
    <div className="admin-shell min-h-dvh bg-[var(--bg)] text-[var(--ink)]">
      <header className="sticky top-0 z-40 top-safe border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="shrink-0" aria-label="SocketType ana sayfa">
              <BrandMark size="sm" />
            </Link>
            <span className="badge badge-danger shrink-0">
              <ShieldCheck size={12} />
              Admin
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <span className="mono hidden truncate text-xs text-[var(--faint)] sm:block">{admin.email}</span>
            <Link href="/map" className="btn btn-ghost btn-sm">
              Haritaya dön
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 md:px-6 md:py-8">
        <AdminNav variant="side" />
        <main className="min-w-0 flex-1">
          <AdminNav variant="strip" />
          {children}
        </main>
      </div>
    </div>
  );
}
