"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type RouteRow = {
  id: string;
  title: string;
  originLabel: string;
  destinationLabel: string;
  createdAt: string;
  user: { email: string; name: string };
};

export default function AdminRoutesPage() {
  const [routes, setRoutes] = useState<RouteRow[]>([]);

  useEffect(() => {
    void fetch("/api/admin/routes")
      .then((r) => r.json())
      .then((data) => setRoutes(data.routes ?? []));
  }, []);

  return (
    <AdminGate>
      <h2 className="font-display text-[22px] font-semibold tracking-tight">Kayıtlı rotalar</h2>
      <div className="mt-4 space-y-2">
        {routes.map((r) => (
          <div
            key={r.id}
            className="panel px-4 py-3"
          >
            <p className="font-semibold">{r.title}</p>
            <p className="text-sm text-[var(--muted)]">
              {r.originLabel} → {r.destinationLabel}
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {r.user.name} · {r.user.email} ·{" "}
              {new Date(r.createdAt).toLocaleString("tr-TR")}
            </p>
          </div>
        ))}
        {routes.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Henüz kayıtlı rota yok.</p>
        ) : null}
      </div>
    </AdminGate>
  );
}
