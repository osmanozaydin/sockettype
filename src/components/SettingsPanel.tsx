"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  AuthUser,
  BrandItem,
  UserSettings,
  UserVehicle,
} from "@/lib/types";
import { Check, Plus, Search } from "lucide-react";
import { Segmented, Sheet } from "@/components/ui/Sheet";
import { VehicleList } from "@/components/VehiclesModal";

type Tab = "profile" | "vehicles" | "route" | "brands";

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
  user: AuthUser;
  onClose: () => void;
  onUserUpdated: (user: AuthUser) => void;
  onOpenVehicles?: () => void;
  onFavoriteBrandsChanged: (brands: BrandItem[]) => void;
  onSettingsChanged?: (settings: UserSettings) => void;
};

export function SettingsPanel({
  open,
  user,
  onClose,
  onUserUpdated,
  onOpenVehicles: _onOpenVehicles,
  onFavoriteBrandsChanged,
  onSettingsChanged,
}: Props) {
  const [tab, setTab] = useState<Tab>("profile");
  const [name, setName] = useState(user.name);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [endSoc, setEndSoc] = useState(20);
  const [chargeTarget, setChargeTarget] = useState(80);
  const [allBrands, setAllBrands] = useState<BrandItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [brandQuery, setBrandQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);
  const [catalogBrands, setCatalogBrands] = useState<string[]>([]);
  const [catalogModels, setCatalogModels] = useState<string[]>([]);
  const [catalogVariants, setCatalogVariants] = useState<CatalogVariant[]>([]);
  const [vehicleBrand, setVehicleBrand] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");
  const [catalogId, setCatalogId] = useState("");
  const [plate, setPlate] = useState("");
  const [nickname, setNickname] = useState("");
  const [vehicleSaving, setVehicleSaving] = useState(false);

  const selectedVariant = useMemo(
    () => catalogVariants.find((v) => v.id === catalogId) ?? null,
    [catalogVariants, catalogId],
  );

  async function loadVehicles() {
    setVehiclesLoading(true);
    try {
      const res = await fetch("/api/vehicles");
      const data = await res.json();
      if (res.ok) setVehicles(data.vehicles ?? []);
    } finally {
      setVehiclesLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setName(user.name);
    setTab("profile");
    setMessage(null);
    setError(null);
    void (async () => {
      try {
        const [settingsRes, brandsRes, favRes, catalogRes] = await Promise.all([
          fetch("/api/settings"),
          fetch("/api/brands"),
          fetch("/api/favorite-brands"),
          fetch("/api/vehicles/catalog"),
        ]);
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          setSettings(data.settings);
          setEndSoc(data.settings.defaultEndSoc);
          setChargeTarget(data.settings.chargeTargetSoc);
        }
        if (brandsRes.ok) {
          const data = await brandsRes.json();
          setAllBrands(data.brands ?? []);
        }
        if (favRes.ok) {
          const data = await favRes.json();
          setSelectedIds(new Set((data.brands ?? []).map((b: BrandItem) => b.id)));
        }
        if (catalogRes.ok) {
          const data = await catalogRes.json();
          setCatalogBrands(data.brands ?? []);
        }
        await loadVehicles();
      } catch {
        setError("Ayarlar yüklenemedi");
      }
    })();
  }, [open, user.name]);

  useEffect(() => {
    if (!vehicleBrand) {
      setCatalogModels([]);
      setVehicleModel("");
      setCatalogVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const res = await fetch(
        `/api/vehicles/catalog?brand=${encodeURIComponent(vehicleBrand)}`,
      );
      const data = await res.json();
      setCatalogModels(data.models ?? []);
      setVehicleModel("");
      setCatalogVariants([]);
      setCatalogId("");
    })();
  }, [vehicleBrand]);

  useEffect(() => {
    if (!vehicleBrand || !vehicleModel) {
      setCatalogVariants([]);
      setCatalogId("");
      return;
    }
    void (async () => {
      const res = await fetch(
        `/api/vehicles/catalog?brand=${encodeURIComponent(vehicleBrand)}&model=${encodeURIComponent(vehicleModel)}`,
      );
      const data = await res.json();
      const next = (data.variants ?? []) as CatalogVariant[];
      setCatalogVariants(next);
      setCatalogId(next[0]?.id ?? "");
    })();
  }, [vehicleBrand, vehicleModel]);

  const filteredBrands = useMemo(() => {
    const q = brandQuery.trim().toLocaleLowerCase("tr-TR");
    if (!q) return allBrands;
    return allBrands.filter((b) =>
      b.name.toLocaleLowerCase("tr-TR").includes(q),
    );
  }, [allBrands, brandQuery]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Kaydedilemedi");
        return;
      }
      onUserUpdated(data.user);
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Profil güncellendi");
    } finally {
      setBusy(false);
    }
  }

  async function saveRouteDefaults() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultEndSoc: endSoc,
          chargeTargetSoc: chargeTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Kaydedilemedi");
        return;
      }
      setSettings(data.settings);
      onSettingsChanged?.(data.settings);
      setMessage("Rota varsayılanları kaydedildi");
    } finally {
      setBusy(false);
    }
  }

  async function saveFavoriteBrands() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/favorite-brands", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandIds: Array.from(selectedIds) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Kaydedilemedi");
        return;
      }
      onFavoriteBrandsChanged(data.brands ?? []);
      setMessage(
        selectedIds.size
          ? `${selectedIds.size} favori firma kaydedildi`
          : "Favori firma filtresi temizlendi",
      );
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "profile", label: "Profil" },
    { id: "vehicles", label: "Araçlar" },
    { id: "route", label: "Rota" },
    { id: "brands", label: "Firmalar" },
  ];

  const pct = (v: number, min: number, max: number) =>
    `${((v - min) / (max - min)) * 100}%`;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Hesap"
      title="Ayarlar"
      maxWidth="max-w-xl"
      toolbar={
        <Segmented
          className="mb-4"
          value={tab}
          onChange={(t) => {
            setTab(t);
            setMessage(null);
            setError(null);
          }}
          items={tabs}
        />
      }
    >
      {error && <p className="notice notice-error mb-3">{error}</p>}
      {message && (
        <p className="notice notice-success mb-3">
          <Check size={16} className="mt-0.5 shrink-0" />
          {message}
        </p>
      )}

      {tab === "profile" ? (
        <form onSubmit={(e) => void saveProfile(e)} className="space-y-4">
          <div className="panel-2 flex items-center gap-4 p-4">
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-xl font-bold text-[#041021]"
              style={{ background: "var(--grad)" }}
            >
              {user.name.trim().charAt(0).toLocaleUpperCase("tr-TR")}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[17px] font-semibold">{user.name}</p>
              <p className="truncate text-sm text-[var(--muted)]">{user.email}</p>
            </div>
          </div>
          <label className="block">
            <span className="field-label">Ad Soyad</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="field"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Mevcut şifre</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="field"
                autoComplete="current-password"
              />
            </label>
            <label className="block">
              <span className="field-label">Yeni şifre</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field"
                autoComplete="new-password"
              />
            </label>
          </div>
          <p className="text-xs text-[var(--faint)]">
            Şifreni değiştirmek istemiyorsan şifre alanlarını boş bırak.
          </p>
          <button type="submit" disabled={busy} className="btn btn-primary btn-lg w-full">
            {busy ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
          </button>
        </form>
      ) : null}

      {tab === "vehicles" ? (
        <div className="space-y-4">
          <VehicleList
            vehicles={vehicles}
            loading={vehiclesLoading}
            onRemove={(id) => {
              void (async () => {
                const res = await fetch(`/api/vehicles/${id}`, { method: "DELETE" });
                if (!res.ok) return;
                setVehicles((prev) => prev.filter((item) => item.id !== id));
              })();
            }}
          />

          <form
            className="panel-2 space-y-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!catalogId) {
                setError("Marka, model ve versiyon seçin");
                return;
              }
              setVehicleSaving(true);
              setError(null);
              setMessage(null);
              void (async () => {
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
                  setPlate("");
                  setNickname("");
                  setMessage("Araç eklendi");
                  await loadVehicles();
                } finally {
                  setVehicleSaving(false);
                }
              })();
            }}
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Plus size={16} className="text-[#7fd9ff]" />
              Yeni araç ekle
            </p>
            <div className="grid gap-2 sm:grid-cols-3">
              <select
                required
                value={vehicleBrand}
                onChange={(e) => setVehicleBrand(e.target.value)}
                className="field"
              >
                <option value="">Marka</option>
                {catalogBrands.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <select
                required
                value={vehicleModel}
                disabled={!vehicleBrand}
                onChange={(e) => setVehicleModel(e.target.value)}
                className="field"
              >
                <option value="">Model</option>
                {catalogModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                required
                value={catalogId}
                disabled={!vehicleModel}
                onChange={(e) => setCatalogId(e.target.value)}
                className="field"
              >
                <option value="">Versiyon</option>
                {catalogVariants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.variant} · {v.wltpKm} km
                  </option>
                ))}
              </select>
            </div>
            {selectedVariant ? (
              <p className="notice notice-info">
                WLTP menzil: <span className="num font-semibold">{selectedVariant.wltpKm} km</span>
              </p>
            ) : null}
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
                placeholder="Plaka (opsiyonel)"
                className="field"
              />
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Takma ad (opsiyonel)"
                className="field"
              />
            </div>
            <button
              type="submit"
              disabled={vehicleSaving}
              className="btn btn-primary btn-lg w-full"
            >
              {vehicleSaving ? "Ekleniyor…" : "Aracı ekle"}
            </button>
          </form>
        </div>
      ) : null}

      {tab === "route" ? (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Rota planlarken kullanılacak varsayılan şarj hedefleri.
          </p>
          {[
            {
              label: "Varışta kalacak şarj",
              value: endSoc,
              set: setEndSoc,
              min: 5,
              max: 80,
              hint: "Hedefe ulaştığında bataryada kalacak minimum oran.",
            },
            {
              label: "İstasyonda şarj hedefi",
              value: chargeTarget,
              set: setChargeTarget,
              min: 50,
              max: 100,
              hint: "Ara duraklarda bu orana kadar şarj edilir.",
            },
          ].map((s) => (
            <div key={s.label} className="panel-2 p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium">{s.label}</span>
                <span className="num font-display text-2xl font-bold">%{s.value}</span>
              </div>
              <input
                type="range"
                min={s.min}
                max={s.max}
                step={5}
                value={s.value}
                onChange={(e) => s.set(Number(e.target.value))}
                className="range mt-2"
                style={{ ["--pct" as string]: pct(s.value, s.min, s.max) }}
              />
              <p className="mt-1 text-xs text-[var(--faint)]">{s.hint}</p>
            </div>
          ))}
          {settings ? null : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveRouteDefaults()}
            className="btn btn-primary btn-lg w-full"
          >
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      ) : null}

      {tab === "brands" ? (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-[var(--muted)]">
            Seçtiğin firmalar haritada ve rotada öncelikli olur. Hiç seçmezsen tüm
            istasyonlar gösterilir.
          </p>
          <div className="search-wrap">
            <Search size={17} />
            <input
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="Firma ara…"
              className="field"
            />
          </div>
          <div className="panel-2 scroll-thin max-h-72 overflow-auto p-1.5">
            {filteredBrands.map((b) => {
              const checked = selectedIds.has(b.id);
              return (
                <label
                  key={b.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                    checked ? "bg-white/[0.06]" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="check"
                    checked={checked}
                    onChange={() => {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(b.id)) next.delete(b.id);
                        else next.add(b.id);
                        return next;
                      });
                    }}
                  />
                  <span className="text-sm font-medium">{b.name}</span>
                </label>
              );
            })}
            {filteredBrands.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-[var(--muted)]">Sonuç yok</p>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="btn btn-ghost btn-lg"
            >
              Temizle
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void saveFavoriteBrands()}
              className="btn btn-primary btn-lg flex-1"
            >
              {busy
                ? "Kaydediliyor…"
                : selectedIds.size
                  ? `${selectedIds.size} firmayı kaydet`
                  : "Kaydet"}
            </button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
