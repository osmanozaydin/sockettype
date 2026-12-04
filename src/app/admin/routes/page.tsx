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
      <h2 className="text-xl font-bold">Kayıtlı rotalar</h2>
      <div className="mt-4 space-y-2">
        {routes.map((r) => (
          <div
            key={r.id}
            className="rounded-2xl border border-[#D5DEE8] bg-white px-4 py-3"
          >
            <p className="font-semibold">{r.title}</p>
            <p className="text-sm text-[#5B6B7C]">
              {r.originLabel} → {r.destinationLabel}
            </p>
            <p className="mt-1 text-xs text-[#5B6B7C]">
              {r.user.name} · {r.user.email} ·{" "}
              {new Date(r.createdAt).toLocaleString("tr-TR")}
            </p>
          </div>
        ))}
        {routes.length === 0 ? (
          <p className="text-sm text-[#5B6B7C]">Henüz kayıtlı rota yok.</p>
        ) : null}
      </div>
    </AdminGate>
  );
}
