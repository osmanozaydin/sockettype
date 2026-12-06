"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Bookmark, Clock, Route as RouteIcon, Share2, Trash2, Zap } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { formatDuration } from "@/lib/route-planner";
import type { RoutePlan, SavedRouteSummary } from "@/lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onOpenRoute: (plan: RoutePlan) => void;
};

export function SavedRoutesPanel({ open, onClose, onOpenRoute }: Props) {
  const [routes, setRoutes] = useState<SavedRouteSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/saved-routes");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Rotalar yüklenemedi");
        return;
      }
      setRoutes(data.routes ?? []);
    } catch {
      setError("Rotalar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    void load();
  }, [open]);

  async function remove(id: string) {
    const res = await fetch(`/api/saved-routes/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setRoutes((prev) => prev.filter((r) => r.id !== id));
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Kütüphane"
      title="Kayıtlı rotalarım"
      maxWidth="max-w-xl"
    >
      {error && <p className="notice notice-error mb-3">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-[104px] rounded-[20px]" />
          ))}
        </div>
      ) : routes.length === 0 ? (
        <div className="flex flex-col items-center rounded-[20px] border border-dashed border-[var(--line-strong)] px-6 py-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Bookmark size={24} />
          </span>
          <p className="mt-4 font-semibold">Henüz kayıtlı rota yok</p>
          <p className="mt-1 max-w-xs text-sm text-[var(--muted)]">
            Bir rota planla ve “Kaydet”e dokun; burada seni bekler.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {routes.map((r) => (
            <div key={r.id} className="panel-2 group p-4">
              <div className="flex items-start gap-3">
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
                  style={{ background: "var(--grad)" }}
                >
                  <RouteIcon size={18} strokeWidth={2.4} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{r.title}</p>
                  <p className="mt-0.5 truncate text-xs text-[var(--muted)]">
                    {r.originLabel} → {r.destinationLabel}
                  </p>
                  {r.plan?.totalDistanceKm != null && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <span className="badge badge-muted num">{r.plan.totalDistanceKm} km</span>
                      <span className="badge badge-muted num">
                        <Clock size={11} />
                        {formatDuration(r.plan.durationSec ?? 0)}
                      </span>
                      {r.plan.stops?.length ? (
                        <span className="badge badge-teal num">
                          <Zap size={11} />
                          {r.plan.stops.length} durak
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenRoute(r.plan);
                    onClose();
                  }}
                  className="btn btn-white btn-sm flex-1"
                >
                  Haritada aç
                  <ArrowRight size={15} />
                </button>
                <Link
                  href={`/sosyal?shareRoute=${r.id}`}
                  className="btn btn-social btn-sm"
                  title="ST Sosyal'de paylaş"
                >
                  <Share2 size={14} />
                  Paylaş
                </Link>
                <button
                  type="button"
                  onClick={() => void remove(r.id)}
                  className="btn btn-danger btn-sm btn-icon"
                  aria-label="Sil"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  );
}
