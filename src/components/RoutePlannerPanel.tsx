"use client";

import { useEffect, useRef, useState } from "react";
import { estimateEtaSeconds, type NavFrame } from "@/lib/navigation";
import { formatDuration } from "@/lib/route-planner";
import { shareRouteToTesla } from "@/lib/share-route";
import type { BrandItem, GeoPlace, RoutePlan, UserVehicle } from "@/lib/types";

export type RoutePreset = {
  key: number;
  place: GeoPlace;
};

type Props = {
  open: boolean;
  userLoggedIn: boolean;
  vehicles: UserVehicle[];
  plan: RoutePlan | null;
  driving: boolean;
  sheetCollapsed?: boolean;
  showCollapsedPeek?: boolean;
  navFrame: NavFrame | null;
  gpsError?: string | null;
  presetDestination?: RoutePreset | null;
  favoriteBrands?: BrandItem[];
  onRequireAuth: () => void;
  onOpenVehicles: () => void;
  onToggleSheetCollapsed?: () => void;
  onPlanReady: (plan: RoutePlan) => void;
  onClearPlan: () => void;
  onStartDriving: () => void;
  onStopDriving: () => void;
  focusedStopId?: number | null;
  onFocusStop?: (stationId: number) => void;
  defaultEndSoc?: number;
  defaultChargeTargetSoc?: number;
  onSaveRoute?: (plan: RoutePlan) => Promise<void> | void;
};

type Step = "form" | "soc" | "result";

export function RoutePlannerPanel({
  open,
  userLoggedIn,
  vehicles,
  plan,
  driving,
  sheetCollapsed = false,
  showCollapsedPeek = true,
  navFrame,
  gpsError = null,
  presetDestination = null,
  favoriteBrands = [],
  onRequireAuth,
  onOpenVehicles,
  onToggleSheetCollapsed,
  onPlanReady,
  onClearPlan,
  onStartDriving,
  onStopDriving,
  focusedStopId = null,
  onFocusStop,
  defaultEndSoc = 20,
  defaultChargeTargetSoc = 80,
  onSaveRoute,
}: Props) {
  const [step, setStep] = useState<Step>("form");
  const [vehicleId, setVehicleId] = useState("");
  const [destQuery, setDestQuery] = useState("");
  const [destResults, setDestResults] = useState<GeoPlace[]>([]);
  const [destination, setDestination] = useState<GeoPlace | null>(null);
  const [origin, setOrigin] = useState<GeoPlace | null>(null);
  const [locating, setLocating] = useState(false);
  const [startSoc, setStartSoc] = useState(80);
  const [endSoc, setEndSoc] = useState(defaultEndSoc);
  const [chargeTargetSoc, setChargeTargetSoc] = useState(defaultChargeTargetSoc);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brandFallbackPrompt, setBrandFallbackPrompt] = useState<string | null>(
    null,
  );
  const [shareHint, setShareHint] = useState<string | null>(null);
  const lastPresetKey = useRef<number | null>(null);
  const advanceToSocWhenReady = useRef(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) ?? null;

  useEffect(() => {
    if (!open) return;
    if (vehicles.length && !vehicleId) {
      setVehicleId(vehicles[0].id);
    }
  }, [open, vehicles, vehicleId]);

  useEffect(() => {
    if (!open) return;
    setEndSoc(defaultEndSoc);
    setChargeTargetSoc(defaultChargeTargetSoc);
  }, [open, defaultEndSoc, defaultChargeTargetSoc]);

  useEffect(() => {
    if (!open || !presetDestination) return;
    if (lastPresetKey.current === presetDestination.key) return;
    lastPresetKey.current = presetDestination.key;

    onStopDriving();
    onClearPlan();
    setShareHint(null);
    setError(null);
    setDestination(presetDestination.place);
    setDestQuery(presetDestination.place.label);
    setDestResults([]);
    setStep("form");
    advanceToSocWhenReady.current = true;

    if (!navigator.geolocation) {
      setError("Tarayıcı konum servisini desteklemiyor");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: "Mevcut konumum",
        });
        setLocating(false);
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "Konum izni reddedildi. Başlangıç için GPS izni gerekli."
            : err.code === err.POSITION_UNAVAILABLE
              ? "GPS konumu alınamıyor."
              : "GPS zaman aşımına uğradı. Tekrar deneyin.";
        setError(message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetDestination]);

  useEffect(() => {
    if (!open || !advanceToSocWhenReady.current) return;
    if (!userLoggedIn || !vehicles.length || !origin || !destination) return;
    advanceToSocWhenReady.current = false;
    setStep("soc");
  }, [open, userLoggedIn, vehicles.length, origin, destination]);

  useEffect(() => {
    if (!destQuery.trim() || destination?.label === destQuery) {
      setDestResults([]);
      return;
    }
    const handle = window.setTimeout(() => {
      void (async () => {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(destQuery.trim())}`);
        const data = await res.json();
        setDestResults(data.results ?? []);
      })();
    }, 350);
    return () => window.clearTimeout(handle);
  }, [destQuery, destination]);

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError("Tarayıcı konum servisini desteklemiyor");
      return;
    }
    setLocating(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: "Mevcut konumum",
        });
        setLocating(false);
      },
      (err) => {
        const message =
          err.code === err.PERMISSION_DENIED
            ? "Konum izni reddedildi. Başlangıç için GPS izni gerekli."
            : err.code === err.POSITION_UNAVAILABLE
              ? "GPS konumu alınamıyor."
              : "GPS zaman aşımına uğradı. Tekrar deneyin.";
        setError(message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function goToSocStep() {
    setError(null);
    if (!userLoggedIn) {
      onRequireAuth();
      return;
    }
    if (!selectedVehicle) {
      setError("Önce bir araç seçin veya ekleyin");
      return;
    }
    if (!origin) {
      setError("Başlangıç konumu gerekli");
      return;
    }
    if (!destination) {
      setError("Varış noktası seçin");
      return;
    }
    setStep("soc");
  }

  async function calculateRoute(allowOtherBrands = false) {
    if (!selectedVehicle || !origin || !destination) return;
    if (endSoc >= startSoc) {
      setError("Varış şarjı, başlangıç şarjından düşük olmalı");
      return;
    }
    setBusy(true);
    setError(null);
    setBrandFallbackPrompt(null);
    try {
      const preferredBrands = favoriteBrands.map((b) => b.name);
      const res = await fetch("/api/route/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin,
          destination,
          wltpKm: selectedVehicle.wltpKm,
          startSoc,
          endSoc,
          chargeTargetSoc,
          preferredBrands:
            preferredBrands.length > 0 ? preferredBrands : undefined,
          allowOtherBrands,
        }),
      });
      const data = (await res.json()) as RoutePlan & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Rota hesaplanamadı");
        return;
      }
      if (data.code === "NEEDS_OTHER_BRANDS") {
        setBrandFallbackPrompt(
          data.error ??
            "Favori firmaların istasyonlarıyla bu rota kurulamadı. Diğer firmalarla rota oluşturayım mı?",
        );
        setStep("soc");
        return;
      }
      if (!data.ok) {
        setError(data.error ?? "Şarj planı oluşturulamadı");
        onPlanReady(data);
        setStep("result");
        return;
      }
      onPlanReady(data);
      setStep("result");
    } catch {
      setError("Rota servisine ulaşılamadı");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  const collapsedMobile = sheetCollapsed;
  const peekEyebrow = driving ? "Sürüş" : "Rota";
  const peekTitle = driving
    ? navFrame
      ? `${navFrame.remainingKm.toFixed(1)} km`
      : "GPS…"
    : plan
      ? `${plan.totalDistanceKm} km · ${formatDuration(plan.durationSec)}`
      : "Nereye?";
  const peekMeta = driving
    ? (() => {
        const eta = navFrame
          ? estimateEtaSeconds(navFrame.remainingKm, navFrame.speedKmh)
          : null;
        return eta != null ? `ETA ${formatDuration(eta)}` : "ETA —";
      })()
    : plan
      ? `${plan.stops.length} durak`
      : "Planla";

  return (
    <>
      {collapsedMobile && showCollapsedPeek && (
        <aside className="pointer-events-auto absolute inset-x-2 bottom-2 z-[950] sm:inset-x-3 sm:bottom-3 md:hidden">
          <button
            type="button"
            onClick={onToggleSheetCollapsed}
            className="mobile-sheet flex w-full flex-col items-stretch rounded-2xl border border-[var(--line)] bg-[rgba(18,32,26,0.94)] px-4 pt-2 pb-3 text-left text-white shadow-[var(--map-shadow)] backdrop-blur"
          >
            <span className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/35" />
            <span className="flex items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold tracking-[0.14em] text-white/60 uppercase">
                  {peekEyebrow}
                </span>
                <span className="block truncate font-[family-name:var(--font-display)] text-lg font-bold">
                  {peekTitle}
                  <span className="ml-2 text-sm font-semibold text-white/70">
                    {peekMeta}
                  </span>
                </span>
              </span>
              <span className="shrink-0 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-semibold">
                Aç
              </span>
            </span>
          </button>
        </aside>
      )}

      <aside
        className={`animate-panel mobile-sheet pointer-events-auto absolute inset-x-2 bottom-2 z-[950] max-h-[min(62vh,34rem)] overflow-auto rounded-2xl border border-[var(--line)] bg-[rgba(255,255,255,0.97)] p-3 shadow-[var(--map-shadow)] backdrop-blur sm:inset-x-3 sm:bottom-3 sm:rounded-3xl sm:p-4 md:inset-x-auto md:top-36 md:left-4 md:bottom-4 md:w-[400px] md:max-h-[calc(100%-10rem)] ${
          collapsedMobile ? "max-md:hidden" : ""
        }`}
      >
      <button
        type="button"
        onClick={onToggleSheetCollapsed}
        className="mb-2 flex w-full flex-col items-center gap-1 md:hidden"
        aria-label="Paneli küçült"
      >
        <span className="h-1 w-10 rounded-full bg-[var(--line)]" />
        <span className="text-[11px] font-semibold text-[var(--muted)]">
          Haritayı görmek için dokun veya haritaya tıkla
        </span>
      </button>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-[var(--accent)] uppercase">
            Rota
          </p>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold">
            {driving ? "Sürüş modu" : "Nereye?"}
          </h2>
        </div>
        {plan && (
          <button
            type="button"
            className="rounded-full px-2 py-1 text-sm text-[var(--muted)] hover:bg-[var(--bg)]"
            onClick={() => {
              onStopDriving();
              onClearPlan();
              setStep("form");
            }}
          >
            Temizle
          </button>
        )}
      </div>

      {step === "form" && (
        <div className="space-y-3">
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Araç</span>
            {vehicles.length === 0 ? (
              <button
                type="button"
                onClick={onOpenVehicles}
                className="w-full rounded-2xl border border-dashed border-[var(--line)] px-3 py-3 text-left text-sm hover:bg-[var(--bg)]"
              >
                Araç ekle…
              </button>
            ) : (
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {(v.nickname ? `${v.nickname} · ` : "") +
                      `${v.brand} ${v.model} · ${v.wltpKm} km`}
                  </option>
                ))}
              </select>
            )}
          </label>

          <div className="space-y-2">
            <span className="block text-sm text-[var(--muted)]">Başlangıç</span>
            <button
              type="button"
              onClick={useMyLocation}
              className="w-full rounded-2xl border border-[var(--line)] px-3 py-2.5 text-left text-sm font-semibold hover:bg-[var(--bg)]"
            >
              {locating
                ? "Konum alınıyor…"
                : origin
                  ? origin.label
                  : "📍 Konumumu kullan"}
            </button>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Nereye?</span>
            <input
              value={destQuery}
              onChange={(e) => {
                setDestQuery(e.target.value);
                setDestination(null);
              }}
              placeholder="Şehir, ilçe, adres…"
              className="w-full rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>

          {destResults.length > 0 && !destination && (
            <div className="max-h-40 overflow-auto rounded-2xl border border-[var(--line)] bg-white">
              {destResults.map((r) => (
                <button
                  key={`${r.lat}-${r.lng}-${r.label}`}
                  type="button"
                  className="block w-full border-b border-[var(--line)] px-3 py-2 text-left text-sm last:border-b-0 hover:bg-[var(--bg)]"
                  onClick={() => {
                    setDestination(r);
                    setDestQuery(r.label);
                    setDestResults([]);
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}

          {error && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          )}

          <button
            type="button"
            onClick={goToSocStep}
            className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-strong)]"
          >
            Git
          </button>
        </div>
      )}

      {step === "soc" && selectedVehicle && (
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted)]">
            {selectedVehicle.brand} {selectedVehicle.model} · WLTP{" "}
            <strong className="text-[var(--ink)]">{selectedVehicle.wltpKm} km</strong>
          </p>

          <label className="block text-sm">
            <div className="mb-1 flex justify-between">
              <span className="text-[var(--muted)]">Başlangıç şarjı</span>
              <strong>%{startSoc}</strong>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={startSoc}
              onChange={(e) => setStartSoc(Number(e.target.value))}
              className="w-full"
            />
          </label>

          <label className="block text-sm">
            <div className="mb-1 flex justify-between">
              <span className="text-[var(--muted)]">Varışta hedef şarj</span>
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
              <span className="text-[var(--muted)]">Ara şarjlarda hedef</span>
              <strong>%{chargeTargetSoc}</strong>
            </div>
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={chargeTargetSoc}
              onChange={(e) => setChargeTargetSoc(Number(e.target.value))}
              className="w-full"
            />
          </label>

          {error && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          )}

          {brandFallbackPrompt && (
            <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] px-3 py-3">
              <p className="text-sm font-medium text-[var(--ink)]">
                {brandFallbackPrompt}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setBrandFallbackPrompt(null)}
                  className="rounded-2xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-semibold hover:bg-[var(--bg)] disabled:opacity-60"
                >
                  Hayır
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void calculateRoute(true)}
                  className="flex-1 rounded-2xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-strong)] disabled:opacity-60"
                >
                  {busy ? "Hesaplanıyor…" : "Evet, diğer firmalarla"}
                </button>
              </div>
            </div>
          )}

          {favoriteBrands.length > 0 && !brandFallbackPrompt ? (
            <p className="text-xs text-[var(--muted)]">
              Öncelik: {favoriteBrands.map((b) => b.name).join(", ")}
            </p>
          ) : null}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setBrandFallbackPrompt(null);
                setStep("form");
              }}
              className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)]"
            >
              Geri
            </button>
            <button
              type="button"
              disabled={busy || Boolean(brandFallbackPrompt)}
              onClick={() => void calculateRoute(false)}
              className="flex-1 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-strong)] disabled:opacity-60"
            >
              {busy ? "Hesaplanıyor…" : "Rota Oluştur"}
            </button>
          </div>
        </div>
      )}

      {step === "result" && plan && !driving && (
        <div className="space-y-3">
          {!plan.ok && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {plan.error}
            </p>
          )}

          {plan.brandMode || plan.llmNotes ? (
            <p className="rounded-2xl bg-[var(--bg)] px-3 py-2 text-xs text-[var(--muted)]">
              {plan.brandMode === "preferred"
                ? "Favori firmalarla planlandı"
                : plan.brandMode === "all" && (plan.preferredBrands?.length ?? 0) > 0
                  ? "Tüm firmalarla planlandı"
                  : null}
              {plan.usedBrands?.length
                ? ` · ${plan.usedBrands.join(", ")}`
                : ""}
              {plan.llmNotes ? ` · ${plan.llmNotes}` : ""}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="rounded-2xl bg-[var(--bg)] px-3 py-2">
              <p className="text-xs text-[var(--muted)]">Mesafe</p>
              <p className="font-semibold">{plan.totalDistanceKm} km</p>
            </div>
            <div className="rounded-2xl bg-[var(--bg)] px-3 py-2">
              <p className="text-xs text-[var(--muted)]">Süre</p>
              <p className="font-semibold">{formatDuration(plan.durationSec)}</p>
            </div>
            <div className="rounded-2xl bg-[var(--bg)] px-3 py-2">
              <p className="text-xs text-[var(--muted)]">Efektif menzil</p>
              <p className="font-semibold">{Math.round(plan.effectiveWltpKm)} km</p>
            </div>
            <div className="rounded-2xl bg-[var(--bg)] px-3 py-2">
              <p className="text-xs text-[var(--muted)]">Varış SoC</p>
              <p className="font-semibold">%{plan.estimatedArrivalSoc}</p>
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-[var(--muted)]">
              Şarj durakları ({plan.stops.length})
            </p>
            {plan.stops.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-[var(--line)] px-3 py-3 text-sm text-[var(--muted)]">
                Ara şarj gerekmiyor.
              </p>
            ) : (
              <div className="space-y-2">
                {plan.stops.map((s) => {
                  const focused = focusedStopId === s.stationId;
                  return (
                    <button
                      key={s.stationId}
                      type="button"
                      onClick={() => onFocusStop?.(s.stationId)}
                      className={`w-full rounded-2xl border px-3 py-2 text-left text-sm transition ${
                        focused
                          ? "border-orange-400 bg-orange-50 shadow-sm"
                          : "border-[var(--line)] bg-white hover:border-orange-300 hover:bg-orange-50/60"
                      }`}
                    >
                      <p className="font-semibold">
                        <span className="mr-1.5 inline-grid h-5 w-5 place-items-center rounded-full bg-orange-500 text-[11px] text-white">
                          {s.order}
                        </span>
                        {s.title}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {s.brand} · ~{s.alongRouteKm} km · varış %{s.arriveSoc} → çıkış %
                        {s.departSoc}
                        {s.available ? "" : " · müsait değil olabilir"}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-xs text-[var(--muted)]">
            {plan.origin.label} → {plan.destination.label}
          </p>

          {shareHint && (
            <p className="rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-strong)]">
              {shareHint}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStep("soc")}
              className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)]"
            >
              Düzenle
            </button>
            <button
              type="button"
              onClick={() => {
                void (async () => {
                  setShareHint(null);
                  const result = await shareRouteToTesla({
                    lat: plan.destination.lat,
                    lng: plan.destination.lng,
                    label: plan.destination.label,
                    originLabel: plan.origin.label,
                  });
                  if (result.ok && result.method === "share") {
                    setShareHint("Paylaşım listesinden Tesla’yı seçin.");
                  } else if (result.ok && result.method === "open") {
                    setShareHint(
                      "Harita açıldı. Mobilde paylaşım listesinden Tesla’ya da gönderebilirsiniz.",
                    );
                  }
                })();
              }}
              className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)]"
            >
              Rotayı paylaş
            </button>
            {onSaveRoute && plan.ok ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  void (async () => {
                    setSaving(true);
                    setShareHint(null);
                    try {
                      await onSaveRoute(plan);
                      setShareHint("Rota kaydedildi.");
                    } catch {
                      setError("Rota kaydedilemedi");
                    } finally {
                      setSaving(false);
                    }
                  })();
                }}
                className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)] disabled:opacity-60"
              >
                {saving ? "Kaydediliyor…" : "Rotayı kaydet"}
              </button>
            ) : null}
            {plan.ok && (
              <button
                type="button"
                onClick={onStartDriving}
                className="min-w-[7rem] flex-1 rounded-2xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white hover:bg-[var(--accent-strong)]"
              >
                Sürüş
              </button>
            )}
          </div>
        </div>
      )}

      {driving && plan && (
        <div className="space-y-3">
          {gpsError && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {gpsError}
            </p>
          )}

          {!gpsError && !navFrame && (
            <p className="rounded-2xl bg-[var(--bg)] px-3 py-2 text-sm text-[var(--muted)]">
              GPS sinyali bekleniyor…
            </p>
          )}

          <div className="rounded-2xl bg-[var(--ink)] px-4 py-3 text-white">
            <p className="text-xs uppercase tracking-wider text-white/70">Kalan</p>
            <p className="font-[family-name:var(--font-display)] text-3xl font-bold">
              {navFrame ? `${navFrame.remainingKm.toFixed(1)} km` : "—"}
            </p>
            <p className="mt-1 text-sm text-white/80">
              {navFrame?.speedKmh != null
                ? `${Math.round(navFrame.speedKmh)} km/s`
                : "Hız bekleniyor"}
              {" · "}
              {(() => {
                const eta = navFrame
                  ? estimateEtaSeconds(navFrame.remainingKm, navFrame.speedKmh)
                  : null;
                return eta != null ? `ETA ${formatDuration(eta)}` : "ETA —";
              })()}
              {" · "}
              {navFrame ? `%${Math.round(navFrame.progressRatio * 100)}` : ""}
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-150"
                style={{
                  width: `${Math.min(100, (navFrame?.progressRatio ?? 0) * 100)}%`,
                }}
              />
            </div>
          </div>

          {navFrame?.offRoute && (
            <p className="rounded-2xl bg-[#fff7ed] px-3 py-2 text-sm text-[var(--warn)]">
              Rota dışındasınız (~{Math.round(navFrame.offRouteMeters)} m). Rotaya
              dönün.
            </p>
          )}

          <div className="rounded-2xl border border-[var(--line)] bg-white px-3 py-3 text-sm">
            <p className="text-xs text-[var(--muted)]">Sıradaki şarj</p>
            {navFrame?.nextStop ? (
              <>
                <p className="font-semibold">
                  {navFrame.nextStop.order}. {navFrame.nextStop.title}
                </p>
                <p className="text-[var(--muted)]">
                  {navFrame.distanceToNextStopKm?.toFixed(1)} km · varış %
                  {navFrame.nextStop.arriveSoc}
                </p>
              </>
            ) : (
              <p className="font-semibold">Varış noktası · ara şarj yok</p>
            )}
          </div>

          {navFrame?.accuracyM != null && (
            <p className="text-xs text-[var(--muted)]">
              GPS doğruluğu: ±{Math.round(navFrame.accuracyM)} m
            </p>
          )}

          {navFrame?.arrived && (
            <p className="rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--accent-strong)]">
              Varışa ulaşıldı.
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              void (async () => {
                setShareHint(null);
                const result = await shareRouteToTesla({
                  lat: plan.destination.lat,
                  lng: plan.destination.lng,
                  label: plan.destination.label,
                  originLabel: plan.origin.label,
                });
                if (result.ok && result.method === "share") {
                  setShareHint("Paylaşım listesinden Tesla’yı seçin.");
                } else if (result.ok && result.method === "open") {
                  setShareHint("Harita açıldı. Tesla’ya paylaşım listesinden gönderebilirsiniz.");
                }
              })();
            }}
            className="w-full rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold hover:bg-[var(--bg)]"
          >
            Rotayı paylaş (Tesla)
          </button>

          {shareHint && (
            <p className="rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent-strong)]">
              {shareHint}
            </p>
          )}

          <button
            type="button"
            onClick={onStopDriving}
            className="w-full rounded-2xl bg-[#fff1eb] px-4 py-3 text-sm font-semibold text-[var(--danger)]"
          >
            Sürüşü Bitir
          </button>
        </div>
      )}
      </aside>
    </>
  );
}
