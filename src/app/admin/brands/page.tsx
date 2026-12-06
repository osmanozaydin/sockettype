"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type BrandRow = {
  id: string;
  name: string;
  favoriteCount: number;
};

export default function AdminBrandsPage() {
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const data = await fetch("/api/admin/brands").then((r) => r.json());
    setBrands(data.brands ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function sync() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Senkron başarısız");
      setMessage(`${data.total} marka senkronlandı`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminGate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-[22px] font-semibold tracking-tight">Firmalar</h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => void sync()}
          className="btn btn-primary"
        >
          {busy ? "Senkron…" : "İstasyonlardan senkronla"}
        </button>
      </div>
      {message ? <p className="mt-2 text-sm text-[var(--accent)]">{message}</p> : null}
      <div className="mt-4 overflow-x-auto panel">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--faint)]">
            <tr>
              <th className="px-3 py-2">Firma</th>
              <th className="px-3 py-2">Favori sayısı</th>
            </tr>
          </thead>
          <tbody>
            {brands.map((b) => (
              <tr key={b.id} className="border-b border-[var(--line)]">
                <td className="px-3 py-2 font-semibold">{b.name}</td>
                <td className="px-3 py-2">{b.favoriteCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminGate>
  );
}
