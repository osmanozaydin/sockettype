"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type Stats = {
  users: number;
  routes: number;
  brands: number;
  brandFavorites: number;
  llmOk: number;
  llmError: number;
};

export default function AdminHomePage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    void (async () => {
      const [users, routes, brands, favorites, logs] = await Promise.all([
        fetch("/api/admin/users").then((r) => r.json()),
        fetch("/api/admin/routes").then((r) => r.json()),
        fetch("/api/admin/brands").then((r) => r.json()),
        fetch("/api/admin/favorites").then((r) => r.json()),
        fetch("/api/admin/llm-logs?limit=100").then((r) => r.json()),
      ]);
      const llmLogs = logs.logs ?? [];
      setStats({
        users: users.users?.length ?? 0,
        routes: routes.routes?.length ?? 0,
        brands: brands.brands?.length ?? 0,
        brandFavorites: favorites.brandFavorites?.length ?? 0,
        llmOk: llmLogs.filter((l: { status: string }) => l.status === "ok")
          .length,
        llmError: llmLogs.filter((l: { status: string }) => l.status === "error")
          .length,
      });
    })();
  }, []);

  return (
    <AdminGate>
      <h2 className="text-xl font-bold">Özet</h2>
      <p className="mt-1 text-sm text-[#5B6B7C]">
        Web + mobil ortak API yönetimi. LLM logları ve ayarlar buradan izlenir.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Kullanıcılar", stats?.users],
          ["Kayıtlı rotalar", stats?.routes],
          ["Firmalar", stats?.brands],
          ["Favori firma kayıtları", stats?.brandFavorites],
          ["LLM OK (son 100)", stats?.llmOk],
          ["LLM hata (son 100)", stats?.llmError],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-2xl border border-[#D5DEE8] bg-white p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6B7C]">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold">
              {value == null ? "…" : value}
            </p>
          </div>
        ))}
      </div>
    </AdminGate>
  );
}
