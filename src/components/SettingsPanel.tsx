"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import type {
  AuthUser,
  BrandItem,
  UserSettings,
  UserVehicle,
} from "@/lib/types";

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

  if (!open) return null;

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "profile", label: "Profil" },
    { id: "vehicles", label: "Araçlarım" },
    { id: "route", label: "Rota" },
    { id: "brands", label: "Firmalar" },
  ];

  return (
    <div className="fixed inset-0 z-[2200] grid place-items-end bg-[rgba(26,35,50,0.45)] p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
      <div className="animate-rise mobile-sheet flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[var(--line)] bg-[var(--bg-elevated)] shadow-[var(--map-shadow)] sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3 border-b border-[var(--line)] p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
              Hesap
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">
              Ayarlar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm text-[var(--muted)] hover:bg-[var(--bg)]"
          >
            Kapat
          </button>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-[var(--line)] px-3 pt-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setMessage(null);
                setError(null);
              }}
              className={`shrink-0 rounded-t-xl px-3 py-2 text-sm font-semibold ${
                tab === t.id
                  ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  : "text-[var(--muted)] hover:bg-[var(--bg)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="overflow-auto p-4 sm:p-5">
          {error ? (
            <p className="mb-3 rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="mb-3 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent-strong)]">
              {message}
            </p>
          ) : null}

          {tab === "profile" ? (
            <form onSubmit={(e) => void saveProfile(e)} className="space-y-3">
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted)]">Ad Soyad</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>
              <p className="text-sm text-[var(--muted)]">{user.email}</p>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted)]">
                  Mevcut şifre (şifre değişimi için)
                </span>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted)]">Yeni şifre</span>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </form>
          ) : null}

          {tab === "vehicles" ? (
            <div className="space-y-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold text-[var(--muted)]">
                  Kayıtlı araçlar
                  {vehiclesLoading
                    ? " (yükleniyor…)"
                    : ` (${vehicles.length})`}
                </h3>
                {vehicles.length === 0 && !vehiclesLoading ? (
                  <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-5 text-center text-sm text-[var(--muted)]">
                    Henüz araç eklemediniz.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {vehicles.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-white px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {v.nickname ? `${v.nickname} · ` : ""}
                            {v.brand} {v.model}
                          </p>
                          <p className="text-sm text-[var(--muted)]">
                            {v.variant ?? "Standart"} · WLTP {v.wltpKm} km
                            {v.plate ? ` · ${v.plate}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              const res = await fetch(`/api/vehicles/${v.id}`, {
                                method: "DELETE",
                              });
                              if (!res.ok) return;
                              setVehicles((prev) =>
                                prev.filter((item) => item.id !== v.id),
                              );
                            })();
                          }}
                          className="shrink-0 rounded-xl border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--danger)] hover:bg-[#fff1eb]"
                        >
                          Sil
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                className="space-y-3 rounded-2xl border border-[var(--line)] bg-white p-3"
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
                <p className="text-sm font-semibold">Yeni araç ekle</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  <select
                    required
                    value={vehicleBrand}
                    onChange={(e) => setVehicleBrand(e.target.value)}
                    className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2"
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
                    className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2 disabled:opacity-50"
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
                    className="rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2 disabled:opacity-50"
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
                  <p className="rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-sm text-[var(--accent-strong)]">
                    WLTP: <strong>{selectedVariant.wltpKm} km</strong>
                  </p>
                ) : null}
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    placeholder="Plaka (opsiyonel)"
                    className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2"
                  />
                  <input
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Takma ad (opsiyonel)"
                    className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2"
                  />
                </div>
                <button
                  type="submit"
                  disabled={vehicleSaving}
                  className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-semibold text-white disabled:opacity-60"
                >
                  {vehicleSaving ? "Ekleniyor…" : "Araç ekle"}
                </button>
              </form>
            </div>
          ) : null}

          {tab === "route" ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--muted)]">
                Rota planlarken kullanılacak varsayılan şarj hedefleri.
                {settings ? "" : ""}
              </p>
              <label className="block text-sm">
                <div className="mb-1 flex justify-between">
                  <span className="text-[var(--muted)]">Varsayılan varış şarjı</span>
                  <strong>%{endSoc}</strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={80}
                  step={5}
                  value={endSoc}
                  onChange={(e) => setEndSoc(Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <label className="block text-sm">
                <div className="mb-1 flex justify-between">
                  <span className="text-[var(--muted)]">
                    İstasyonda maksimum şarj
                  </span>
                  <strong>%{chargeTarget}</strong>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={5}
                  value={chargeTarget}
                  onChange={(e) => setChargeTarget(Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveRouteDefaults()}
                className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-semibold text-white disabled:opacity-60"
              >
                {busy ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </div>
          ) : null}

          {tab === "brands" ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--muted)]">
                Seçtiğin firmalar ilk açılışta haritada öncelikli gösterilir.
                Hiç seçmezsen tüm istasyonlar gelir.
              </p>
              <input
                value={brandQuery}
                onChange={(e) => setBrandQuery(e.target.value)}
                placeholder="Firma ara…"
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
              />
              <div className="max-h-64 space-y-1 overflow-auto rounded-2xl border border-[var(--line)] bg-white p-2">
                {filteredBrands.map((b) => {
                  const checked = selectedIds.has(b.id);
                  return (
                    <label
                      key={b.id}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-[var(--bg)]"
                    >
                      <input
                        type="checkbox"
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
                  <p className="px-3 py-4 text-sm text-[var(--muted)]">
                    Sonuç yok
                  </p>
                ) : null}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold"
                >
                  Temizle
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void saveFavoriteBrands()}
                  className="flex-1 rounded-2xl bg-[var(--accent)] px-4 py-3 font-semibold text-white disabled:opacity-60"
                >
                  {busy ? "Kaydediliyor…" : "Kaydet"}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
