"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { BookmarkPlus, Check, Clock, Loader2, Navigation, Route as RouteIcon, X, Zap } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { formatRouteDuration, projectPreview, type RoutePreview, type SharedRoute } from "@/lib/post-route";
import type { SavedRouteSummary } from "@/lib/types";

/** Rota çizgisinin SVG önizlemesi (harita karosu olmadan, hafif). */
export function RouteSketch({
  preview,
  height = 150,
  width = 600,
}: {
  preview: RoutePreview;
  height?: number;
  width?: number;
}) {
  const w = width;
  const p = projectPreview(preview, w, height, 18);
  const grid = `rs-grid-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="block h-auto w-full" role="img" aria-label="Rota önizlemesi">
      <defs>
        <pattern id={grid} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="var(--line)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={w} height={height} fill="var(--bg-sunken)" />
      <rect width={w} height={height} fill={`url(#${grid})`} />
      <path d={p.path} fill="none" stroke="var(--surface)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d={p.path} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {p.stops.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="7" fill="var(--teal)" stroke="var(--surface)" strokeWidth="2.5" />
          <path d={`M${x - 1.5} ${y - 3.5}l-2 4h3l-1 3.5 3.5-4.5h-3l1.5-3z`} fill="#fff" />
        </g>
      ))}
      <circle cx={p.origin[0]} cy={p.origin[1]} r="6" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
      <circle cx={p.destination[0]} cy={p.destination[1]} r="7" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2.5" />
    </svg>
  );
}

function Stat({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-2)]">
      {icon}
      {children}
    </span>
  );
}

/** Gönderideki paylaşılan rota kartı. */
export function SharedRouteCard({
  postId,
  route,
  mine,
  onRequireAuth,
  loggedIn,
}: {
  postId: string;
  route: SharedRoute;
  mine: boolean;
  loggedIn: boolean;
  onRequireAuth?: () => void;
}) {
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [saveCount, setSaveCount] = useState(route.saveCount);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!loggedIn) return onRequireAuth?.();
    setState("saving");
    setError(null);
    try {
      const res = await fetch(`/api/social/posts/${postId}/route-plan`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydedilemedi");
      setSaveCount(data.saveCount ?? saveCount);
      setState("saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
      setState("idle");
    }
  }

  return (
    <div className="mx-4 mt-3 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)]">
      <Link href={`/map?sharedRoute=${postId}`} title="Haritada aç" className="block">
        <RouteSketch preview={route.preview} />
      </Link>
      <div className="space-y-2 px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-[14px] font-semibold leading-snug">
          <RouteIcon size={14} className="shrink-0 text-[var(--accent)]" />
          <span className="min-w-0 truncate">
            {route.originLabel} → {route.destinationLabel}
          </span>
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          <Stat icon={<Navigation size={12} />}>{Math.round(route.distanceKm)} km</Stat>
          <Stat icon={<Clock size={12} />}>{formatRouteDuration(route.durationSec)}</Stat>
          <Stat icon={<Zap size={12} />}>{route.stopCount ? `${route.stopCount} şarj molası` : "Molasız"}</Stat>
          {saveCount ? <Stat icon={<BookmarkPlus size={12} />}>{saveCount} kişi kaydetti</Stat> : null}
        </div>
        {route.brands.length ? (
          <p className="truncate text-xs text-[var(--muted)]">{route.brands.join(" · ")}</p>
        ) : null}
        {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}
        <div className="flex gap-2 pt-1">
          <Link href={`/map?sharedRoute=${postId}`} className="btn btn-primary btn-sm flex-1">
            <Navigation size={14} />
            Haritada aç
          </Link>
          {!mine ? (
            <button
              type="button"
              onClick={() => void save()}
              disabled={state !== "idle"}
              className="btn btn-ghost btn-sm flex-1"
            >
              {state === "saving" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : state === "saved" ? (
                <Check size={14} className="text-[var(--teal)]" />
              ) : (
                <BookmarkPlus size={14} />
              )}
              {state === "saved" ? "Rotalarına eklendi" : "Rotalarıma kaydet"}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export type RouteAttachment = Pick<SavedRouteSummary, "id" | "title" | "originLabel" | "destinationLabel"> & {
  distanceKm: number;
  stopCount: number;
};

export function toAttachment(r: SavedRouteSummary): RouteAttachment {
  return {
    id: r.id,
    title: r.title,
    originLabel: r.originLabel,
    destinationLabel: r.destinationLabel,
    distanceKm: r.plan?.totalDistanceKm ?? 0,
    stopCount: r.plan?.stops?.length ?? 0,
  };
}

/** Oluşturucuda seçili rota çipi. */
export function RouteChip({ route, onRemove }: { route: RouteAttachment; onRemove: () => void }) {
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-[10px] border border-[var(--line)] bg-[var(--bg-sunken)] px-3 py-2 sm:ml-[50px]">
      <RouteIcon size={15} className="shrink-0 text-[var(--accent)]" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold">
          {route.originLabel} → {route.destinationLabel}
        </p>
        <p className="text-xs text-[var(--muted)]">
          {Math.round(route.distanceKm)} km · {route.stopCount ? `${route.stopCount} şarj molası` : "molasız"}
        </p>
      </div>
      <button type="button" onClick={onRemove} className="btn btn-quiet btn-sm btn-icon" aria-label="Rotayı kaldır">
        <X size={14} />
      </button>
    </div>
  );
}

/** Kayıtlı rotalardan paylaşılacak olanı seçme. */
export function RoutePicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (route: RouteAttachment) => void;
}) {
  const [routes, setRoutes] = useState<SavedRouteSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/saved-routes")
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (cancelled) return;
        if (!ok) throw new Error(d.error ?? "Rotalar yüklenemedi");
        setRoutes(d.routes ?? []);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Rotalar yüklenemedi"));
    return () => {
      cancelled = true;
    };
  }, [open]);

  return (
    <Sheet open={open} onClose={onClose} eyebrow="ST Sosyal" title="Rota paylaş" description="Kayıtlı rotalarından birini gönderine ekle.">
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {!routes && !error ? (
        <div className="space-y-2">
          <div className="skeleton h-16 rounded-[12px]" />
          <div className="skeleton h-16 rounded-[12px]" />
        </div>
      ) : null}
      {routes && !routes.length ? (
        <div className="py-6 text-center">
          <p className="font-semibold">Henüz kayıtlı rotan yok</p>
          <p className="mt-1 text-sm text-[var(--muted)]">Haritada bir rota planla ve kaydet, sonra burada paylaş.</p>
          <Link href="/map?plan=1" className="btn btn-primary btn-sm mt-4">
            Rota planla
          </Link>
        </div>
      ) : null}
      <div className="space-y-2">
        {routes?.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => {
              onPick(toAttachment(r));
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-[12px] border border-[var(--line)] p-2 text-left transition hover:bg-[var(--surface-hover)]"
          >
            <div className="w-28 shrink-0 overflow-hidden rounded-[8px]">
              {r.plan?.coords?.length ? (
                <RouteSketch
                  width={224}
                  height={150}
                  preview={{
                    line: r.plan.coords
                      .filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 60)) === 0)
                      .map(([lng, lat]) => [lat, lng] as [number, number]),
                    stops: r.plan.stops ?? [],
                    origin: r.plan.origin,
                    destination: r.plan.destination,
                  }}
                />
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">
                {r.originLabel} → {r.destinationLabel}
              </p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {Math.round(r.plan?.totalDistanceKm ?? 0)} km · {formatRouteDuration(r.plan?.durationSec ?? 0)} ·{" "}
                {r.plan?.stops?.length ? `${r.plan.stops.length} mola` : "molasız"}
              </p>
            </div>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
