"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type { UserVehicle } from "@/lib/types";

type CatalogVariant = {
  id: string;
  brand: string;
  model: string;
  variant: string;
  wltpKm: number;
  batteryKwh?: number;
};

type Props = {
  open: boolean;
  onClose: () => void;
};

export function VehiclesModal({ open, onClose }: Props) {
  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [variants, setVariants] = useState<CatalogVariant[]>([]);

  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [catalogId, setCatalogId] = useState("");
  const [plate, setPlate] = useState("");
  const [nickname, setNickname] = useState("");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMessage, setOkMessage] = useState<string | null>(null);

  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === catalogId) ?? null,
    [variants, catalogId],
  );

  async function loadVehicles() {
    setLoading(true);
    try {
      const res = await fetch("/api/vehicles");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Araçlar yüklenemedi");
        return;
      }
      setVehicles(data.vehicles ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setError(null);
    setOkMessage(null);
    void (async () => {
      const brandsRes = await fetch("/api/vehicles/catalog");
      const brandsData = await brandsRes.json();
      setBrands(brandsData.brands ?? []);
      await loadVehicles();
    })();
  }, [open]);

  useEffect(() => {
    if (!brand) {
      setModels([]);
      setModel("");
      setVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const res = await fetch(
        `/api/vehicles/catalog?brand=${encodeURIComponent(brand)}`,
      );
      const data = await res.json();
      setModels(data.models ?? []);
      setModel("");
      setVariants([]);
      setCatalogId("");
    })();
  }, [brand]);

  useEffect(() => {
    if (!brand || !model) {
      setVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const res = await fetch(
        `/api/vehicles/catalog?brand=${encodeURIComponent(brand)}&model=${encodeURIComponent(model)}`,
      );
      const data = await res.json();
      const next = (data.variants ?? []) as CatalogVariant[];
      setVariants(next);
      setCatalogId(next[0]?.id ?? "");
    })();
  }, [brand, model]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!catalogId) {
      setError("Marka, model ve versiyon seçin");
      return;
    }
    setSaving(true);
    setError(null);
    setOkMessage(null);
    try {
      const res = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          catalogId,
          plate: plate.trim() || null,
          nickname: nickname.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Araç eklenemedi");
        return;
      }
      setOkMessage("Araç eklendi");
      setPlate("");
      setNickname("");
      await loadVehicles();
    } finally {
      setSaving(false);
    }
  }

  async function removeVehicle(id: string) {
    setError(null);
    const res = await fetch(`/api/vehicles/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Silinemedi");
      return;
    }
    setVehicles((prev) => prev.filter((v) => v.id !== id));
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2100] grid place-items-end bg-[rgba(18,32,26,0.45)] p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
      <div className="animate-rise mobile-sheet max-h-[92dvh] w-full max-w-2xl overflow-auto rounded-t-3xl border border-[var(--line)] bg-[var(--bg-elevated)] p-4 shadow-[var(--map-shadow)] sm:rounded-3xl sm:p-5 md:p-6">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
              Garajım
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">
              Araçlarım
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Türkiye’deki elektrikli araç marka/modellerinden seçin. WLTP menzili
              otomatik gelir, plaka isteğe bağlıdır.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm text-[var(--muted)] hover:bg-[var(--bg)]"
          >
            Kapat
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3 rounded-3xl border border-[var(--line)] bg-white p-4">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted)]">Marka</span>
              <select
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              >
                <option value="">Seçin</option>
                {brands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted)]">Model</span>
              <select
                required
                value={model}
                disabled={!brand}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2 disabled:opacity-50"
              >
                <option value="">Seçin</option>
                {models.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted)]">Versiyon</span>
              <select
                required
                value={catalogId}
                disabled={!model}
                onChange={(e) => setCatalogId(e.target.value)}
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2 disabled:opacity-50"
              >
                <option value="">Seçin</option>
                {variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.variant} · {v.wltpKm} km
                  </option>
                ))}
              </select>
            </label>
          </div>

          {selectedVariant && (
            <div className="rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent-strong)]">
              WLTP menzil: <strong>{selectedVariant.wltpKm} km</strong>
              {selectedVariant.batteryKwh
                ? ` · Batarya ~${selectedVariant.batteryKwh} kWh`
                : ""}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted)]">
                Plaka <span className="opacity-70">(opsiyonel)</span>
              </span>
              <input
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="34 ABC 123"
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-[var(--muted)]">
                Takma ad <span className="opacity-70">(opsiyonel)</span>
              </span>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Örn. Aile aracı"
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          )}
          {okMessage && (
            <p className="rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent-strong)]">
              {okMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-strong)] disabled:opacity-60"
          >
            {saving ? "Kaydediliyor..." : "Araç Ekle"}
          </button>
        </form>

        <div className="mt-5">
          <h3 className="mb-3 text-sm font-semibold text-[var(--muted)]">
            Kayıtlı araçlar {loading ? "(yükleniyor...)" : `(${vehicles.length})`}
          </h3>
          {vehicles.length === 0 && !loading ? (
            <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-6 text-center text-sm text-[var(--muted)]">
              Henüz araç eklemediniz.
            </p>
          ) : (
            <div className="space-y-2">
              {vehicles.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 py-3"
                >
                  <div>
                    <p className="font-semibold">
                      {v.nickname ? `${v.nickname} · ` : ""}
                      {v.brand} {v.model}
                    </p>
                    <p className="text-sm text-[var(--muted)]">
                      {v.variant ?? "Standart"} · WLTP {v.wltpKm} km
                      {v.plate ? ` · ${v.plate}` : " · Plaka yok"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void removeVehicle(v.id)}
                    className="rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[#fff1eb]"
                  >
                    Sil
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
