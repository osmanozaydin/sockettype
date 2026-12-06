"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Car,
  Check,
  ChevronUp,
  CircleStop,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  Pencil,
  Plus,
  RotateCcw,
  Route as RouteIcon,
  Share2,
  Star,
  X,
  Zap,
  Info,
} from "lucide-react";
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
  onClose?: () => void;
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
  onClose,
}: Props) {
  const [step, setStep] = useState<Step>("form");
  // Dışarıdan gelen plan (kayıtlı ya da ST Sosyal'de paylaşılan rota) doğrudan sonuç adımında açılır
  const [seenPlan, setSeenPlan] = useState(plan);
  if (plan !== seenPlan) {
    setSeenPlan(plan);
    if (plan && step !== "result") setStep("result");
  }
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

  async function shareDestination(drivingHint = false) {
    if (!plan) return;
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
        drivingHint
          ? "Harita açıldı. Tesla’ya paylaşım listesinden gönderebilirsiniz."
          : "Harita açıldı. Mobilde paylaşım listesinden Tesla’ya da gönderebilirsiniz.",
      );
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
  const etaSec = navFrame
    ? estimateEtaSeconds(navFrame.remainingKm, navFrame.speedKmh)
    : null;
  const peekMeta = driving
    ? etaSec != null
      ? `ETA ${formatDuration(etaSec)}`
      : "ETA —"
    : plan
      ? `${plan.stops.length} durak`
      : "Planla";

  const stepIndex = step === "form" ? 0 : step === "soc" ? 1 : 2;
  const pct = (v: number, min: number, max: number) =>
    `${((v - min) / (max - min)) * 100}%`;

  const sliders = [
    { label: "Şu anki şarj", value: startSoc, set: setStartSoc, min: 10, max: 100 },
    { label: "Varışta kalsın", value: endSoc, set: setEndSoc, min: 5, max: 80 },
    {
      label: "Durakta şarj et",
      value: chargeTargetSoc,
      set: setChargeTargetSoc,
      min: 50,
      max: 100,
    },
  ];

  return (
    <>
      {collapsedMobile && showCollapsedPeek && (
        <aside
          className="pointer-events-auto absolute inset-x-3 z-[950] md:hidden"
          style={{ bottom: "calc(max(14px, env(safe-area-inset-bottom)) + 78px)" }}
        >
          <button
            type="button"
            onClick={onToggleSheetCollapsed}
            className="glass-strong animate-panel flex w-full items-center gap-3 rounded-[20px] p-2.5 pr-3 text-left"
          >
            <span
              className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white"
              style={{ background: driving ? "#fff" : "var(--grad)" }}
            >
              {driving ? (
                <Navigation size={20} strokeWidth={2.4} />
              ) : (
                <RouteIcon size={20} strokeWidth={2.4} />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="eyebrow block text-[10px]">{peekEyebrow}</span>
              <span className="mt-0.5 block truncate text-[15px] font-semibold">
                <span className="num">{peekTitle}</span>
                <span className="ml-2 text-[13px] font-normal text-[var(--muted)]">
                  {peekMeta}
                </span>
              </span>
            </span>
            <ChevronUp size={20} className="text-[var(--muted)]" />
          </button>
        </aside>
      )}

      <aside
        className={`animate-sheet glass-strong pointer-events-auto absolute inset-x-0 bottom-0 z-[950] flex max-h-[80dvh] flex-col rounded-t-[30px] md:inset-x-auto md:bottom-4 md:left-4 md:max-h-none md:w-[400px] md:rounded-[20px] ${
          driving ? "md:top-4" : "md:top-[92px]"
        } ${collapsedMobile ? "max-md:hidden" : ""}`}
      >
        <button
          type="button"
          onClick={onToggleSheetCollapsed}
          className="flex w-full shrink-0 justify-center pb-1 pt-2.5 md:hidden"
          aria-label="Paneli küçült"
        >
          <span className="grabber" />
        </button>

        <div className="flex shrink-0 items-start justify-between gap-2 px-5 pb-3 pt-1 md:pt-5">
          <div>
            <p className="eyebrow">{driving ? "Navigasyon" : "Rota planlayıcı"}</p>
            <h2 className="font-display mt-1 text-[26px] leading-none">
              {driving
                ? "Sürüş modu"
                : step === "result"
                  ? "Planın hazır"
                  : step === "soc"
                    ? "Şarj durumu"
                    : "Nereye gidiyoruz?"}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            {plan && !driving && (
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => {
                  onStopDriving();
                  onClearPlan();
                  setStep("form");
                }}
              >
                <RotateCcw size={14} />
                Sıfırla
              </button>
            )}
            {!driving && onClose && (
              <button
                type="button"
                onClick={onClose}
                className="btn btn-quiet btn-sm btn-icon hidden md:inline-flex"
                aria-label="Kapat"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>

        {!driving && (
          <div className="flex shrink-0 gap-1.5 px-5 pb-4">
            {["Hedef", "Şarj", "Plan"].map((label, i) => (
              <div key={label} className="flex-1">
                <div
                  className="h-1 rounded-full transition-all duration-500"
                  style={{
                    background:
                      i <= stepIndex ? "var(--grad)" : "rgba(20,22,26,0.08)",
                  }}
                />
                <p
                  className={`mt-1.5 text-[11px] font-medium ${
                    i === stepIndex ? "text-[var(--ink)]" : "text-[var(--faint)]"
                  }`}
                >
                  {label}
                </p>
              </div>
            ))}
          </div>
        )}

        <div className="scroll-thin safe-bottom min-h-0 flex-1 overflow-y-auto px-5 md:pb-5">
          {/* ── FORM ── */}
          {step === "form" && (
            <div className="space-y-4">
              <div>
                <span className="field-label">Araç</span>
                {vehicles.length === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenVehicles}
                    className="flex w-full items-center gap-3 rounded-[14px] border border-dashed border-[var(--line-strong)] px-4 py-3.5 text-left text-sm text-[var(--ink-2)] transition hover:bg-black/[0.04]"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                      <Plus size={18} />
                    </span>
                    Garajına araç ekle
                  </button>
                ) : (
                  <div className="search-wrap">
                    <Car size={17} />
                    <select
                      value={vehicleId}
                      onChange={(e) => setVehicleId(e.target.value)}
                      className="field"
                    >
                      {vehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {(v.nickname ? `${v.nickname} · ` : "") +
                            `${v.brand} ${v.model} · ${v.wltpKm} km`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="panel-2 relative p-1.5">
                <span className="absolute left-[23px] top-[38px] h-[calc(100%-76px)] border-l-2 border-dotted border-white/15" />
                <button
                  type="button"
                  onClick={useMyLocation}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-black/[0.04]"
                >
                  <span className="relative z-10 h-[18px] w-[18px] shrink-0 rounded-full border-[3px] border-[var(--surface-2)] bg-white shadow-[0_0_0_1px_rgba(20,22,26,0.3)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] text-[var(--faint)]">Başlangıç</span>
                    <span
                      className={`block truncate text-[14.5px] ${
                        origin ? "text-[var(--ink)]" : "text-[var(--accent)]"
                      }`}
                    >
                      {locating
                        ? "Konum alınıyor…"
                        : origin
                          ? origin.label
                          : "Konumumu kullan"}
                    </span>
                  </span>
                  {locating ? (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[var(--teal)]" />
                  ) : (
                    <LocateFixed size={18} className="text-[var(--accent)]" />
                  )}
                </button>
                <div className="my-0.5 ml-11 mr-3 h-px bg-[var(--line)]" />
                <label className="flex cursor-text items-center gap-3 rounded-xl px-3 py-2.5">
                  <span className="relative z-10 h-[18px] w-[18px] shrink-0 rounded-[6px] border-[3px] border-[var(--surface-2)] bg-[var(--teal)] shadow-[0_0_0_1px_rgba(18,146,92,0.5)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[11px] text-[var(--faint)]">Varış</span>
                    <input
                      value={destQuery}
                      onChange={(e) => {
                        setDestQuery(e.target.value);
                        setDestination(null);
                      }}
                      placeholder="Şehir, ilçe, adres…"
                      className="w-full bg-transparent text-[14.5px] text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
                    />
                  </span>
                  {destination && <Check size={18} className="text-[var(--teal)]" />}
                </label>
              </div>

              {destResults.length > 0 && !destination && (
                <div className="panel-2 scroll-thin max-h-52 overflow-auto p-1.5">
                  {destResults.map((r) => (
                    <button
                      key={`${r.lat}-${r.lng}-${r.label}`}
                      type="button"
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-[var(--ink-2)] transition hover:bg-black/[0.05] hover:text-[var(--ink)]"
                      onClick={() => {
                        setDestination(r);
                        setDestQuery(r.label);
                        setDestResults([]);
                      }}
                    >
                      <MapPin size={16} className="shrink-0 text-[var(--muted)]" />
                      <span className="line-clamp-2">{r.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {error && <p className="notice notice-error">{error}</p>}

              <button
                type="button"
                onClick={goToSocStep}
                className="btn btn-primary btn-lg w-full"
              >
                Devam et
                <ArrowRight size={18} strokeWidth={2.4} />
              </button>
            </div>
          )}

          {/* ── SOC ── */}
          {step === "soc" && selectedVehicle && (
            <div className="space-y-5">
              <div className="panel-2 flex items-center gap-4 p-4">
                <div className="relative h-[68px] w-[38px] shrink-0 rounded-[10px] border-2 border-white/25 p-[3px]">
                  <span className="absolute -top-[6px] left-1/2 h-[4px] w-3 -translate-x-1/2 rounded-t-sm bg-white/25" />
                  <div className="flex h-full w-full flex-col justify-end overflow-hidden rounded-[6px] bg-black/[0.05]">
                    <div
                      className="w-full rounded-[5px] transition-all duration-300"
                      style={{
                        height: `${startSoc}%`,
                        background: "var(--accent)",
                      }}
                    />
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="num font-display text-[40px] leading-none">
                    %{startSoc}
                  </p>
                  <p className="mt-1.5 truncate text-sm text-[var(--muted)]">
                    {selectedVehicle.brand} {selectedVehicle.model} · WLTP{" "}
                    <span className="num text-[var(--ink-2)]">
                      {selectedVehicle.wltpKm} km
                    </span>
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {sliders.map((s) => (
                  <label key={s.label} className="block">
                    <div className="mb-1 flex items-baseline justify-between">
                      <span className="text-sm text-[var(--ink-2)]">{s.label}</span>
                      <span className="num text-[15px] text-[var(--ink)]">%{s.value}</span>
                    </div>
                    <input
                      type="range"
                      min={s.min}
                      max={s.max}
                      step={5}
                      value={s.value}
                      onChange={(e) => s.set(Number(e.target.value))}
                      className="range"
                      style={{ ["--pct" as string]: pct(s.value, s.min, s.max) }}
                    />
                  </label>
                ))}
              </div>

              {error && <p className="notice notice-error">{error}</p>}

              {brandFallbackPrompt && (
                <div className="notice notice-warn flex-col gap-3">
                  <p>{brandFallbackPrompt}</p>
                  <div className="flex w-full gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setBrandFallbackPrompt(null)}
                      className="btn btn-ghost btn-sm"
                    >
                      Hayır
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void calculateRoute(true)}
                      className="btn btn-primary btn-sm flex-1"
                    >
                      {busy ? "Hesaplanıyor…" : "Evet, diğer firmalarla"}
                    </button>
                  </div>
                </div>
              )}

              {favoriteBrands.length > 0 && !brandFallbackPrompt ? (
                <p className="flex items-start gap-2 text-xs leading-relaxed text-[var(--muted)]">
                  <Star
                    size={13}
                    className="mt-0.5 shrink-0 text-[var(--amber)]"
                    fill="currentColor"
                  />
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
                  className="btn btn-ghost btn-lg w-[52px] px-0"
                  aria-label="Geri"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  type="button"
                  disabled={busy || Boolean(brandFallbackPrompt)}
                  onClick={() => void calculateRoute(false)}
                  className="btn btn-primary btn-lg flex-1"
                >
                  {busy ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#041021]/25 border-t-[#041021]" />
                      Hesaplanıyor…
                    </>
                  ) : (
                    <>
                      <RouteIcon size={17} />
                      Rotayı oluştur
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ── RESULT ── */}
          {step === "result" && plan && !driving && (
            <div className="space-y-4">
              {!plan.ok && <p className="notice notice-error">{plan.error}</p>}

              <div className="ring-grad relative overflow-hidden rounded-[20px] bg-black/[0.03] p-4">
                <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[#1fd8b0]/20 hidden blur-2xl" />
                <div className="relative flex items-end justify-between gap-3">
                  <div>
                    <p className="num font-display text-[38px] leading-none">
                      {plan.totalDistanceKm}
                      <span className="ml-1 text-lg text-[var(--muted)]">km</span>
                    </p>
                    <p className="num mt-1.5 text-sm text-[var(--ink-2)]">
                      {formatDuration(plan.durationSec)}
                    </p>
                  </div>
                  <span className="badge badge-teal">
                    <Zap size={12} strokeWidth={2.6} />
                    {plan.stops.length === 0 ? "Şarjsız" : `${plan.stops.length} durak`}
                  </span>
                </div>
                <div className="relative mt-4 grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-black/[0.04] px-3 py-2.5">
                    <p className="text-[11px] text-[var(--faint)]">Efektif menzil</p>
                    <p className="num mt-0.5 text-[15px]">
                      {Math.round(plan.effectiveWltpKm)} km
                    </p>
                  </div>
                  <div className="rounded-xl bg-black/[0.04] px-3 py-2.5">
                    <p className="text-[11px] text-[var(--faint)]">Varışta batarya</p>
                    <p className="num mt-0.5 text-[15px] text-[var(--teal)]">
                      %{plan.estimatedArrivalSoc}
                    </p>
                  </div>
                </div>
              </div>

              {plan.brandMode || plan.llmNotes ? (
                <p className="notice notice-info text-xs">
                  <Info size={14} className="mt-0.5 shrink-0" />
                  <span>
                    {plan.brandMode === "preferred"
                      ? "Favori firmalarla planlandı"
                      : plan.brandMode === "all" &&
                          (plan.preferredBrands?.length ?? 0) > 0
                        ? "Tüm firmalarla planlandı"
                        : null}
                    {plan.usedBrands?.length ? ` · ${plan.usedBrands.join(", ")}` : ""}
                    {plan.llmNotes ? ` · ${plan.llmNotes}` : ""}
                  </span>
                </p>
              ) : null}

              {/* Zaman çizelgesi */}
              <div className="relative">
                <span className="absolute bottom-6 left-[15px] top-6 w-[2px] rounded-full bg-[var(--line-strong)]" />
                <div className="flex items-center gap-3 py-2">
                  <span className="route-endpoint start relative z-10 shrink-0">A</span>
                  <p className="min-w-0 truncate text-sm text-[var(--ink-2)]">
                    {plan.origin.label}
                  </p>
                </div>
                {plan.stops.length === 0 ? (
                  <p className="py-2 pl-11 text-sm text-[var(--muted)]">
                    Ara şarj gerekmiyor.
                  </p>
                ) : (
                  plan.stops.map((s) => {
                    const focused = focusedStopId === s.stationId;
                    return (
                      <button
                        key={s.stationId}
                        type="button"
                        onClick={() => onFocusStop?.(s.stationId)}
                        className={`my-1 -ml-2 flex w-[calc(100%+8px)] items-start gap-3 rounded-[14px] p-2 text-left transition ${
                          focused ? "bg-black/[0.08]" : "hover:bg-black/[0.04]"
                        }`}
                      >
                        <span
                          className={`relative z-10 ml-[1px] grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[13px] font-bold text-white ${
                            focused ? "bg-white" : ""
                          }`}
                          style={focused ? undefined : { background: "var(--grad)" }}
                        >
                          {s.order}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">
                            {s.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-[var(--muted)]">
                            {s.brand} · <span className="num">~{s.alongRouteKm} km</span>
                          </span>
                          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="badge badge-amber num">%{s.arriveSoc}</span>
                            <ArrowRight size={12} className="text-[var(--faint)]" />
                            <span className="badge badge-teal num">%{s.departSoc}</span>
                            {!s.available && (
                              <span className="badge badge-muted">Meşgul olabilir</span>
                            )}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
                <div className="flex items-center gap-3 py-2">
                  <span className="route-endpoint end relative z-10 shrink-0">B</span>
                  <p className="min-w-0 truncate text-sm text-[var(--ink-2)]">
                    {plan.destination.label}
                  </p>
                </div>
              </div>

              {shareHint && <p className="notice notice-info text-xs">{shareHint}</p>}

              <div className="space-y-2 pt-1">
                {plan.ok && (
                  <button
                    type="button"
                    onClick={onStartDriving}
                    className="btn btn-primary btn-lg w-full"
                  >
                    <Navigation size={18} strokeWidth={2.4} />
                    Sürüşe başla
                  </button>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setStep("soc")}
                    className="btn btn-ghost px-2"
                  >
                    <Pencil size={15} />
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => void shareDestination()}
                    className="btn btn-ghost px-2"
                  >
                    <Share2 size={15} />
                    Paylaş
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
                      className="btn btn-ghost px-2"
                    >
                      <Bookmark size={15} />
                      {saving ? "…" : "Kaydet"}
                    </button>
                  ) : (
                    <span />
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ── DRIVING ── */}
          {driving && plan && (
            <div className="space-y-3">
              {gpsError && <p className="notice notice-error">{gpsError}</p>}
              {!gpsError && !navFrame && (
                <p className="notice notice-info">
                  <span className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-white/20 border-t-[#8db8ff]" />
                  GPS sinyali bekleniyor…
                </p>
              )}

              <div className="relative overflow-hidden rounded-[20px] bg-[var(--ink)] p-5 text-[var(--bg)]">
                <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#1fd8b0]/40 hidden blur-2xl" />
                <div className="relative">
                  <p className="text-[11px] font-semibold text-white/55">
                    Kalan mesafe
                  </p>
                  <p className="num font-display mt-1 text-[34px] leading-none tracking-tight">
                    {navFrame ? navFrame.remainingKm.toFixed(1) : "—"}
                    <span className="ml-1 text-xl text-white/50">km</span>
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      [
                        "Hız",
                        navFrame?.speedKmh != null
                          ? `${Math.round(navFrame.speedKmh)} km/s`
                          : "—",
                      ],
                      ["Varış", etaSec != null ? formatDuration(etaSec) : "—"],
                      [
                        "İlerleme",
                        navFrame ? `%${Math.round(navFrame.progressRatio * 100)}` : "—",
                      ],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-xl bg-white/10 px-2.5 py-2">
                        <p className="text-[10.5px] text-white/55">{k}</p>
                        <p className="num mt-0.5 text-[13.5px] font-semibold">{v}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full transition-[width] duration-150"
                      style={{
                        width: `${Math.min(100, (navFrame?.progressRatio ?? 0) * 100)}%`,
                        background: "var(--accent)",
                      }}
                    />
                  </div>
                </div>
              </div>

              {navFrame?.offRoute && (
                <p className="notice notice-warn">
                  Rota dışındasınız (~
                  <span className="num">{Math.round(navFrame.offRouteMeters)}</span> m).
                  Rotaya dönün.
                </p>
              )}

              <div className="panel-2 flex items-center gap-3 p-3.5">
                <span
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] text-white"
                  style={{ background: "var(--grad)" }}
                >
                  {navFrame?.nextStop ? (
                    <span className="text-[15px] font-bold">{navFrame.nextStop.order}</span>
                  ) : (
                    <Flag size={18} strokeWidth={2.4} />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-[var(--faint)]">Sıradaki şarj</p>
                  {navFrame?.nextStop ? (
                    <>
                      <p className="truncate text-[14.5px] font-semibold">
                        {navFrame.nextStop.title}
                      </p>
                      <p className="num text-xs text-[var(--muted)]">
                        {navFrame.distanceToNextStopKm?.toFixed(1)} km · varış %
                        {navFrame.nextStop.arriveSoc}
                      </p>
                    </>
                  ) : (
                    <p className="text-[14.5px] font-semibold">
                      Varış noktası · ara şarj yok
                    </p>
                  )}
                </div>
              </div>

              {navFrame?.arrived && (
                <p className="notice notice-success font-semibold">
                  <Check size={16} className="mt-0.5" />
                  Varışa ulaşıldı.
                </p>
              )}

              {navFrame?.accuracyM != null && (
                <p className="num text-center text-[11px] text-[var(--faint)]">
                  GPS doğruluğu ±{Math.round(navFrame.accuracyM)} m
                </p>
              )}

              {shareHint && <p className="notice notice-info text-xs">{shareHint}</p>}

              <div className="grid grid-cols-[1fr_auto] gap-2">
                <button
                  type="button"
                  onClick={onStopDriving}
                  className="btn btn-danger btn-lg"
                >
                  <CircleStop size={18} />
                  Sürüşü bitir
                </button>
                <button
                  type="button"
                  onClick={() => void shareDestination(true)}
                  className="btn btn-ghost btn-lg"
                  aria-label="Rotayı Tesla’ya paylaş"
                >
                  <Share2 size={17} />
                  Tesla
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
