"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Car, Gauge, Plus, Trash2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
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

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Garaj"
      title="Araçlarım"
      description="Türkiye’deki elektrikli araçlardan seç; WLTP menzili otomatik gelir."
      maxWidth="max-w-2xl"
      zIndex={2300}
    >
      <VehicleList
        vehicles={vehicles}
        loading={loading}
        onRemove={(id) => void removeVehicle(id)}
      />

      <form onSubmit={onSubmit} className="panel-2 mt-5 space-y-3 p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Plus size={16} className="text-[var(--accent)]" />
          Yeni araç ekle
        </p>
        <div className="grid gap-2.5 md:grid-cols-3">
          <label className="block">
            <span className="field-label">Marka</span>
            <select
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="field"
            >
              <option value="">Seçin</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Model</span>
            <select
              required
              value={model}
              disabled={!brand}
              onChange={(e) => setModel(e.target.value)}
              className="field"
            >
              <option value="">Seçin</option>
              {models.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="field-label">Versiyon</span>
            <select
              required
              value={catalogId}
              disabled={!model}
              onChange={(e) => setCatalogId(e.target.value)}
              className="field"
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
          <div className="ring-grad flex items-center gap-4 rounded-[14px] bg-black/[0.03] px-4 py-3">
            <Gauge size={22} className="text-[var(--teal)]" />
            <div>
              <p className="text-[11px] text-[var(--faint)]">WLTP menzil</p>
              <p className="num text-lg">
                {selectedVariant.wltpKm} km
                {selectedVariant.batteryKwh ? (
                  <span className="ml-2 text-sm text-[var(--muted)]">
                    · ~{selectedVariant.batteryKwh} kWh
                  </span>
                ) : null}
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-2.5 md:grid-cols-2">
          <label className="block">
            <span className="field-label">Plaka (opsiyonel)</span>
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="34 ABC 123"
              className="field"
            />
          </label>
          <label className="block">
            <span className="field-label">Takma ad (opsiyonel)</span>
            <input
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Örn. Aile aracı"
              className="field"
            />
          </label>
        </div>

        {error && <p className="notice notice-error">{error}</p>}
        {okMessage && <p className="notice notice-success">{okMessage}</p>}

        <button type="submit" disabled={saving} className="btn btn-primary btn-lg w-full">
          {saving ? "Kaydediliyor…" : "Aracı ekle"}
        </button>
      </form>
    </Sheet>
  );
}

export function VehicleList({
  vehicles,
  loading,
  onRemove,
}: {
  vehicles: UserVehicle[];
  loading: boolean;
  onRemove: (id: string) => void;
}) {
  if (loading && vehicles.length === 0) {
    return (
      <div className="space-y-2">
        <div className="skeleton h-[76px] rounded-[18px]" />
        <div className="skeleton h-[76px] rounded-[18px]" />
      </div>
    );
  }
  if (vehicles.length === 0) {
    return (
      <div className="flex items-center gap-4 rounded-[20px] border border-dashed border-[var(--line-strong)] p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent)]">
          <Car size={22} />
        </span>
        <div>
          <p className="font-semibold">Garajın boş</p>
          <p className="text-sm text-[var(--muted)]">
            Rota planlamak için en az bir araç ekle.
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {vehicles.map((v) => (
        <div key={v.id} className="panel-2 flex items-center gap-3 p-3.5">
          <span
            className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] text-white"
            style={{ background: "var(--grad)" }}
          >
            <Car size={22} strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {v.nickname ? `${v.nickname} · ` : ""}
              {v.brand} {v.model}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <span className="badge badge-muted">{v.variant ?? "Standart"}</span>
              <span className="badge badge-teal num">{v.wltpKm} km</span>
              {v.plate && <span className="badge badge-muted num">{v.plate}</span>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onRemove(v.id)}
            className="btn btn-danger btn-sm btn-icon shrink-0"
            aria-label="Aracı sil"
          >
            <Trash2 size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
