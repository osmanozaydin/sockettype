"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

export default function AdminFavoritesPage() {
  const [stationFavorites, setStationFavorites] = useState<
    Array<{
      id: string;
      stationId: number;
      user: { name: string; email: string };
      createdAt: string;
    }>
  >([]);
  const [brandFavorites, setBrandFavorites] = useState<
    Array<{
      id: string;
      brand: { name: string };
      user: { name: string; email: string };
      createdAt: string;
    }>
  >([]);

  useEffect(() => {
    void fetch("/api/admin/favorites")
      .then((r) => r.json())
      .then((data) => {
        setStationFavorites(data.stationFavorites ?? []);
        setBrandFavorites(data.brandFavorites ?? []);
      });
  }, []);

  return (
    <AdminGate>
      <h2 className="text-xl font-bold">Favoriler</h2>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
          <h3 className="font-semibold">Favori firmalar</h3>
          <div className="mt-3 space-y-2">
            {brandFavorites.map((f) => (
              <div key={f.id} className="rounded-xl bg-[#F3F6FB] px-3 py-2 text-sm">
                <p className="font-semibold">{f.brand.name}</p>
                <p className="text-[#5B6B7C]">
                  {f.user.name} · {f.user.email}
                </p>
              </div>
            ))}
            {brandFavorites.length === 0 ? (
              <p className="text-sm text-[#5B6B7C]">Kayıt yok</p>
            ) : null}
          </div>
        </section>
        <section className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
          <h3 className="font-semibold">Favori istasyonlar</h3>
          <div className="mt-3 space-y-2">
            {stationFavorites.map((f) => (
              <div key={f.id} className="rounded-xl bg-[#F3F6FB] px-3 py-2 text-sm">
                <p className="font-semibold">İstasyon #{f.stationId}</p>
                <p className="text-[#5B6B7C]">
                  {f.user.name} · {f.user.email}
                </p>
              </div>
            ))}
            {stationFavorites.length === 0 ? (
              <p className="text-sm text-[#5B6B7C]">Kayıt yok</p>
            ) : null}
          </div>
        </section>
      </div>
    </AdminGate>
  );
}
