"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Flag,
  Loader2,
  MapPin,
  Pin,
  Plus,
  Repeat2,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  Zap,
} from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import {
  SOCKET_OPTIONS,
  STRATEGY_OPTIONS,
  alongKmOf,
  formatKwh,
  formatTl,
  socketLabel,
  strategyLabel,
  thinCoords,
  timelineOf,
  toVia,
  type TimelineItem,
} from "@/lib/route-options";
import type { GeoPlace, RoutePlan, RouteStrategy, RouteViaItem, SocketFilter } from "@/lib/types";

/* ───────────────────────── Tercih seçici ───────────────────────── */

export function RoutePrefsPicker({
  strategy,
  socketFilter,
  onStrategy,
  onSocketFilter,
  compact = false,
}: {
  strategy: RouteStrategy;
  socketFilter: SocketFilter;
  onStrategy: (s: RouteStrategy) => void;
  onSocketFilter: (s: SocketFilter) => void;
  compact?: boolean;
}) {
  const hint = STRATEGY_OPTIONS.find((o) => o.id === strategy)?.hint;
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-sm text-[var(--ink-2)]">Rota tercihi</p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {STRATEGY_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              data-active={strategy === o.id}
              onClick={() => onStrategy(o.id)}
              className="chip justify-center"
            >
              {o.id === "auto" ? <Sparkles size={13} /> : null}
              {o.label}
            </button>
          ))}
        </div>
        {!compact && hint ? <p className="mt-1.5 text-xs text-[var(--muted)]">{hint}</p> : null}
      </div>
      <div>
        <p className="mb-1.5 text-sm text-[var(--ink-2)]">Şarj soketi</p>
        <div className="seg w-full">
          {SOCKET_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              data-on={socketFilter === o.id}
              onClick={() => onSocketFilter(o.id)}
              className="flex-1"
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Düzenlenebilir durak listesi ───────────────────────── */

type PickerState = { mode: "replace"; index: number; aroundKm: number } | { mode: "add" } | null;

export function EditableStops({
  plan,
  busy,
  focusedStopId,
  onFocusStop,
  onApply,
}: {
  plan: RoutePlan;
  busy: boolean;
  focusedStopId: number | null;
  onFocusStop?: (stationId: number) => void;
  /** Yeni durak listesiyle yeniden planla. fill=false: aynen kullan */
  onApply: (via: RouteViaItem[], fill: boolean) => void;
}) {
  const items = useMemo(() => timelineOf(plan), [plan]);
  const [selected, setSelected] = useState<number | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [pendingPlace, setPendingPlace] = useState<GeoPlace | null>(null);
  // Kullanıcının kendisi seçtiği istasyonlar (yeniden oluştururken korunur)
  const [pinned, setPinned] = useState<Set<number>>(() => new Set());

  const apply = (next: TimelineItem[], fill = false) => {
    setSelected(null);
    onApply(toVia(next), fill);
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    apply(next);
  };

  const remove = (i: number) => apply(items.filter((_, k) => k !== i));

  const placeStation = (st: CorridorStation) => {
    setPinned((p) => new Set(p).add(st.id));
    const stop = {
      order: 0,
      stationId: st.id,
      title: st.title,
      brand: st.brand,
      lat: st.lat,
      lng: st.lng,
      alongRouteKm: st.alongKm,
      arriveSoc: 0,
      departSoc: 0,
      available: st.available,
    };
    const entry: TimelineItem = { kind: "charge", along: st.alongKm, stop };
    if (picker?.mode === "replace") {
      const next = [...items];
      next[picker.index] = entry;
      apply(next);
    } else {
      const next = [...items];
      const at = next.findIndex((it) => it.along > st.alongKm);
      next.splice(at < 0 ? next.length : at, 0, entry);
      apply(next);
    }
    setPicker(null);
  };

  const addWaypoint = (regenerate: boolean) => {
    if (!pendingPlace) return;
    const along = alongKmOf(plan.coords, pendingPlace.lat, pendingPlace.lng);
    const wp: TimelineItem = {
      kind: "waypoint",
      along,
      wp: { label: pendingPlace.label, lat: pendingPlace.lat, lng: pendingPlace.lng, alongRouteKm: along, arriveSoc: 0 },
    };
    const base = regenerate
      ? items.filter((it) => it.kind === "waypoint" || pinned.has(it.stop.stationId))
      : items;
    const next = [...base];
    const at = next.findIndex((it) => it.along > along);
    next.splice(at < 0 ? next.length : at, 0, wp);
    setPendingPlace(null);
    apply(next, regenerate);
  };

  const warnings = plan.warnings ?? [];
  const stationIds = plan.stops.map((s) => s.stationId);

  return (
    <div className="space-y-3">
      {(plan.strategy && plan.strategy !== "auto") || (plan.socketFilter && plan.socketFilter !== "any") || plan.edited ? (
        <div className="flex flex-wrap gap-1.5">
          {plan.strategy && plan.strategy !== "auto" ? <span className="badge badge-blue">{strategyLabel(plan.strategy)}</span> : null}
          {plan.socketFilter && plan.socketFilter !== "any" ? (
            <span className="badge badge-violet">{socketLabel(plan.socketFilter)}</span>
          ) : null}
          {plan.edited ? <span className="badge badge-amber">Elle düzenlendi</span> : null}
        </div>
      ) : null}

      {plan.chargeTimeSec || plan.chargeCost ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-black/[0.04] px-3 py-2.5">
            <p className="text-[11px] text-[var(--faint)]">Toplam şarj süresi</p>
            <p className="num mt-0.5 text-[15px]">{plan.chargeTimeSec ? `${Math.round(plan.chargeTimeSec / 60)} dk` : "—"}</p>
          </div>
          <div className="rounded-xl bg-black/[0.04] px-3 py-2.5">
            <p className="text-[11px] text-[var(--faint)]">Tahmini şarj ücreti</p>
            <p className="num mt-0.5 text-[15px]">{plan.chargeCost != null ? `~${formatTl(plan.chargeCost)}` : "Bilinmiyor"}</p>
          </div>
        </div>
      ) : null}

      {warnings.length ? (
        <div className="notice notice-warn flex-col items-stretch gap-2">
          {warnings.map((w) => (
            <p key={w} className="flex items-start gap-2 text-[13px]">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
          {plan.edited && warnings.some((w) => /batarya/i.test(w)) ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onApply(toVia(items), true)}
              className="btn btn-primary btn-sm self-start"
            >
              <Wand2 size={14} />
              Eksik şarj duraklarını otomatik ekle
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Zaman çizelgesi */}
      <div className="relative">
        <span className="absolute bottom-6 left-[15px] top-6 w-[2px] rounded-full bg-[var(--line-strong)]" />
        <div className="flex items-center gap-3 py-2">
          <span className="route-endpoint start relative z-10 shrink-0">A</span>
          <p className="min-w-0 truncate text-sm text-[var(--ink-2)]">{plan.origin.label}</p>
        </div>

        {items.length === 0 ? <p className="py-2 pl-11 text-sm text-[var(--muted)]">Ara şarj gerekmiyor.</p> : null}

        {items.map((it, i) => {
          const isSel = selected === i;
          if (it.kind === "waypoint") {
            return (
              <div key={`wp-${i}`} className={`my-1 -ml-2 w-[calc(100%+8px)] rounded-[14px] p-2 ${isSel ? "bg-black/[0.06]" : ""}`}>
                <button type="button" onClick={() => setSelected(isSel ? null : i)} className="flex w-full items-start gap-3 text-left">
                  <span className="relative z-10 ml-[1px] grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-[var(--amber)] text-white">
                    <Flag size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold">{it.wp.label}</span>
                    <span className="mt-0.5 block text-xs text-[var(--muted)]">
                      Ara durak · <span className="num">~{Math.round(it.wp.alongRouteKm)} km</span> · varış{" "}
                      <span className="num">%{it.wp.arriveSoc}</span>
                    </span>
                    {it.wp.warning ? <span className="mt-1 block text-xs text-[var(--danger)]">{it.wp.warning}</span> : null}
                  </span>
                </button>
                {isSel ? <RowActions i={i} n={items.length} busy={busy} onMove={move} onRemove={remove} /> : null}
              </div>
            );
          }
          const s = it.stop;
          const focused = focusedStopId === s.stationId;
          return (
            <div
              key={`st-${s.stationId}-${i}`}
              className={`my-1 -ml-2 w-[calc(100%+8px)] rounded-[14px] p-2 transition ${
                isSel || focused ? "bg-black/[0.06]" : "hover:bg-black/[0.04]"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onFocusStop?.(s.stationId);
                  setSelected(isSel ? null : i);
                }}
                className="flex w-full items-start gap-3 text-left"
              >
                <span
                  className="relative z-10 ml-[1px] grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[13px] font-bold text-white"
                  style={{ background: "var(--grad)" }}
                >
                  {s.order}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[14px] font-semibold">{s.title}</span>
                    {pinned.has(s.stationId) ? <Pin size={12} className="shrink-0 text-[var(--accent)]" /> : null}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">
                    {s.brand} · <span className="num">~{Math.round(s.alongRouteKm)} km</span>
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="badge badge-amber num">%{s.arriveSoc}</span>
                    <ArrowRight size={12} className="text-[var(--faint)]" />
                    <span className="badge badge-teal num">%{s.departSoc}</span>
                    {s.socketType ? (
                      <span className="badge badge-blue num">
                        <Zap size={11} />
                        {s.socketType}
                        {s.powerKw ? ` ${Math.round(s.powerKw)} kW` : ""}
                      </span>
                    ) : null}
                    {!s.available && <span className="badge badge-muted">Meşgul olabilir</span>}
                  </span>
                  {s.chargeMin != null || s.pricePerKwh != null ? (
                    <span className="num mt-1 block text-xs text-[var(--ink-2)]">
                      {s.chargeMin != null ? `~${s.chargeMin} dk şarj` : ""}
                      {s.chargeMin != null && s.pricePerKwh != null ? " · " : ""}
                      {s.pricePerKwh != null ? formatKwh(s.pricePerKwh) : ""}
                      {s.cost != null ? ` · ~${formatTl(s.cost)}` : ""}
                    </span>
                  ) : null}
                  {s.warning ? <span className="mt-1 block text-xs text-[var(--amber)]">{s.warning}</span> : null}
                </span>
              </button>
              {isSel ? (
                <RowActions
                  i={i}
                  n={items.length}
                  busy={busy}
                  onMove={move}
                  onRemove={remove}
                  onReplace={() => setPicker({ mode: "replace", index: i, aroundKm: s.alongRouteKm })}
                />
              ) : null}
            </div>
          );
        })}

        <div className="flex items-center gap-3 py-2">
          <span className="route-endpoint end relative z-10 shrink-0">B</span>
          <p className="min-w-0 truncate text-sm text-[var(--ink-2)]">{plan.destination.label}</p>
        </div>
      </div>

      {pendingPlace ? (
        <div className="notice notice-info flex-col items-stretch gap-2.5">
          <p className="text-[13px]">
            <strong>{pendingPlace.label}</strong> ara durak olarak eklenecek. Yeni durağa göre şarj durakları yeniden
            oluşturulsun mu?
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => addWaypoint(true)} className="btn btn-primary btn-sm">
              <Wand2 size={14} />
              Evet, yeniden oluştur
            </button>
            <button type="button" disabled={busy} onClick={() => addWaypoint(false)} className="btn btn-ghost btn-sm">
              Hayır, sadece ekle
            </button>
            <button type="button" onClick={() => setPendingPlace(null)} className="btn btn-quiet btn-sm">
              Vazgeç
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy || items.length >= 12} onClick={() => setPicker({ mode: "add" })} className="btn btn-ghost btn-sm">
          <Zap size={14} />
          İstasyon ekle
        </button>
        <button type="button" disabled={busy || items.length >= 12} onClick={() => setPlaceOpen(true)} className="btn btn-ghost btn-sm">
          <Plus size={14} />
          Durak ekle
        </button>
      </div>
      {plan.edited ? (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setPinned(new Set());
            onApply(toVia(items.filter((it) => it.kind === "waypoint")), true);
          }}
          className="btn btn-quiet btn-sm w-full"
        >
          <Sparkles size={14} />
          Şarj duraklarını sistem seçsin
        </button>
      ) : null}
      {busy ? (
        <p className="flex items-center justify-center gap-2 text-xs text-[var(--muted)]">
          <Loader2 size={13} className="animate-spin" />
          Rota güncelleniyor…
        </p>
      ) : null}

      <StationPicker
        state={picker}
        plan={plan}
        exclude={stationIds}
        onClose={() => setPicker(null)}
        onPick={placeStation}
      />
      <PlaceSearch
        open={placeOpen}
        onClose={() => setPlaceOpen(false)}
        onPick={(p) => {
          setPlaceOpen(false);
          setPendingPlace(p);
        }}
      />
    </div>
  );
}

function RowActions({
  i,
  n,
  busy,
  onMove,
  onRemove,
  onReplace,
}: {
  i: number;
  n: number;
  busy: boolean;
  onMove: (i: number, dir: -1 | 1) => void;
  onRemove: (i: number) => void;
  onReplace?: () => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 pl-11">
      {onReplace ? (
        <button type="button" disabled={busy} onClick={onReplace} className="btn btn-ghost btn-sm">
          <Repeat2 size={14} />
          Değiştir
        </button>
      ) : null}
      <button type="button" disabled={busy || i === 0} onClick={() => onMove(i, -1)} className="btn btn-ghost btn-sm btn-icon" aria-label="Yukarı taşı">
        <ArrowUp size={14} />
      </button>
      <button type="button" disabled={busy || i === n - 1} onClick={() => onMove(i, 1)} className="btn btn-ghost btn-sm btn-icon" aria-label="Aşağı taşı">
        <ArrowDown size={14} />
      </button>
      <button type="button" disabled={busy} onClick={() => onRemove(i)} className="btn btn-ghost btn-sm text-[var(--danger)]">
        <Trash2 size={14} />
        Kaldır
      </button>
    </div>
  );
}

/* ───────────────────────── İstasyon seçici ───────────────────────── */

type CorridorStation = {
  id: number;
  title: string;
  brand: string;
  lat: number;
  lng: number;
  available: boolean;
  alongKm: number;
  offsetKm: number;
  dcKw: number | null;
  acKw: number | null;
  dcPrice: number | null;
  acPrice: number | null;
  known: boolean;
};

function StationPicker({
  state,
  plan,
  exclude,
  onClose,
  onPick,
}: {
  state: PickerState;
  plan: RoutePlan;
  exclude: number[];
  onClose: () => void;
  onPick: (s: CorridorStation) => void;
}) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ key: string; list: CorridorStation[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = state != null;
  const aroundKm = state?.mode === "replace" ? state.aroundKm : undefined;
  const key = `${open}|${aroundKm ?? ""}|${q.trim()}|${plan.socketFilter ?? "any"}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      fetch("/api/route/stations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          coords: thinCoords(plan.coords),
          aroundKm,
          windowKm: aroundKm != null ? 45 : undefined,
          q: q.trim() || undefined,
          socketFilter: plan.socketFilter ?? "any",
          exclude: exclude.slice(0, 30),
          limit: 40,
        }),
      })
        .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
        .then(({ ok, d }) => {
          if (cancelled) return;
          if (!ok) throw new Error(d.error ?? "İstasyonlar yüklenemedi");
          setError(null);
          setResult({ key, list: d.stations ?? [] });
        })
        .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "İstasyonlar yüklenemedi"));
    }, q ? 350 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const loading = open && result?.key !== key && !error;
  const list = result?.list ?? [];

  return (
    <Sheet
      open={open}
      onClose={() => {
        setQ("");
        onClose();
      }}
      eyebrow="Rota"
      title={state?.mode === "replace" ? "Durağı değiştir" : "Rotaya istasyon ekle"}
      description={
        state?.mode === "replace"
          ? "Bu durağın yakınındaki, rota üzerindeki istasyonlar."
          : "Rota boyunca uygun istasyonlar. Seçtiğin istasyon güzergahtaki yerine eklenir."
      }
      toolbar={
        <label className="field flex items-center gap-2">
          <Search size={15} className="shrink-0 text-[var(--faint)]" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="İstasyon ya da firma ara"
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
        </label>
      }
    >
      {error ? <p className="notice notice-error">{error}</p> : null}
      {loading && !list.length ? (
        <div className="space-y-2">
          <div className="skeleton h-16 rounded-[12px]" />
          <div className="skeleton h-16 rounded-[12px]" />
          <div className="skeleton h-16 rounded-[12px]" />
        </div>
      ) : null}
      {!loading && !list.length && !error ? (
        <p className="py-6 text-center text-sm text-[var(--muted)]">Uygun istasyon bulunamadı.</p>
      ) : null}
      <div className={`space-y-2 ${loading ? "opacity-60" : ""}`}>
        {list.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setQ("");
              onPick(s);
            }}
            className="flex w-full items-start gap-3 rounded-[12px] border border-[var(--line)] p-3 text-left transition hover:bg-[var(--surface-hover)]"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--bg-sunken)] text-[var(--accent)]">
              <Zap size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-semibold">{s.title}</span>
              <span className="mt-0.5 block text-xs text-[var(--muted)]">
                {s.brand} · <span className="num">{Math.round(s.alongKm)}. km</span>
                {s.offsetKm >= 0.5 ? ` · yoldan ${s.offsetKm.toLocaleString("tr-TR")} km` : " · yol üstünde"}
              </span>
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                {s.dcKw ? <span className="badge badge-blue num">DC {Math.round(s.dcKw)} kW</span> : null}
                {s.acKw ? <span className="badge badge-muted num">AC {Math.round(s.acKw)} kW</span> : null}
                {s.dcPrice != null || s.acPrice != null ? (
                  <span className="badge badge-teal num">
                    {formatKwh(Math.min(...[s.dcPrice, s.acPrice].filter((x): x is number => x != null)))}
                  </span>
                ) : null}
                {!s.known ? <span className="badge badge-muted">Detay alınamadı</span> : null}
                {!s.available ? <span className="badge badge-amber">Meşgul olabilir</span> : null}
              </span>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

/* ───────────────────────── Ara durak arama ───────────────────────── */

function PlaceSearch({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (p: GeoPlace) => void }) {
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ q: string; list: GeoPlace[] } | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) return;
    let cancelled = false;
    const handle = window.setTimeout(() => {
      fetch(`/api/geocode?q=${encodeURIComponent(term)}`)
        .then((r) => r.json())
        .then((d) => !cancelled && setResult({ q: term, list: d.results ?? [] }))
        .catch(() => !cancelled && setResult({ q: term, list: [] }));
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [q, open]);

  const term = q.trim();
  const list = term.length >= 2 && result ? result.list : [];
  const loading = term.length >= 2 && result?.q !== term;

  return (
    <Sheet
      open={open}
      onClose={() => {
        setQ("");
        onClose();
      }}
      eyebrow="Rota"
      title="Ara durak ekle"
      description="Yolculuğa uğramak istediğin bir yer ekle: şehir, adres ya da mekan."
      toolbar={
        <label className="field flex items-center gap-2">
          <Search size={15} className="shrink-0 text-[var(--faint)]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Yer ara"
            className="min-w-0 flex-1 bg-transparent outline-none"
          />
          {loading ? <Loader2 size={14} className="animate-spin text-[var(--faint)]" /> : null}
        </label>
      }
    >
      {term.length < 2 ? <p className="py-4 text-center text-sm text-[var(--muted)]">En az 2 harf yaz.</p> : null}
      {!loading && term.length >= 2 && !list.length ? (
        <p className="py-4 text-center text-sm text-[var(--muted)]">Sonuç yok.</p>
      ) : null}
      <div className="space-y-1">
        {list.map((p) => (
          <button
            key={`${p.lat},${p.lng}`}
            type="button"
            onClick={() => {
              setQ("");
              onPick(p);
            }}
            className="flex w-full items-center gap-3 rounded-[10px] px-2.5 py-2.5 text-left transition hover:bg-[var(--surface-hover)]"
          >
            <MapPin size={16} className="shrink-0 text-[var(--accent)]" />
            <span className="min-w-0 truncate text-sm">{p.label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
