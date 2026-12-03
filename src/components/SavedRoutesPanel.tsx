"use client";

import { useEffect, useState } from "react";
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[2200] grid place-items-end bg-[rgba(26,35,50,0.45)] p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
      <div className="animate-rise mobile-sheet max-h-[92dvh] w-full max-w-xl overflow-auto rounded-t-3xl border border-[var(--line)] bg-[var(--bg-elevated)] p-4 shadow-[var(--map-shadow)] sm:rounded-3xl sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[var(--accent)] uppercase">
              Rotalar
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">
              Kayıtlı Rotalarım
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

        {error ? (
          <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
            {error}
          </p>
        ) : null}

        {loading ? (
          <p className="text-sm text-[var(--muted)]">Yükleniyor…</p>
        ) : routes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-8 text-center text-sm text-[var(--muted)]">
            Henüz kayıtlı rota yok. Rota planlayıp “Rotayı kaydet” deyin.
          </p>
        ) : (
          <div className="space-y-2">
            {routes.map((r) => (
              <div
                key={r.id}
                className="rounded-2xl border border-[var(--line)] bg-white p-3"
              >
                <p className="font-semibold">{r.title}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {r.originLabel} → {r.destinationLabel}
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {r.plan?.totalDistanceKm != null
                    ? `${r.plan.totalDistanceKm} km · ${formatDuration(r.plan.durationSec ?? 0)}`
                    : null}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenRoute(r.plan);
                      onClose();
                    }}
                    className="flex-1 rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white"
                  >
                    Aç
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(r.id)}
                    className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm font-semibold text-[var(--danger)]"
                  >
                    Sil
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
