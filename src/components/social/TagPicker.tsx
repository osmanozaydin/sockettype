"use client";

import { useEffect, useState } from "react";
import { Building2, Loader2, LocateFixed, MapPin, Search, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";

export type StationTag = { id: number; name: string; brand: string | null };
export type BrandTag = { id: string; name: string };

/** Seçili etiketleri gösteren küçük çipler (oluşturucuda). */
export function TagChips({
  stations,
  brands,
  onRemoveStation,
  onRemoveBrand,
}: {
  stations: StationTag[];
  brands: BrandTag[];
  onRemoveStation: (id: number) => void;
  onRemoveBrand: (id: string) => void;
}) {
  if (!stations.length && !brands.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5 sm:ml-[50px]">
      {stations.map((s) => (
        <span key={s.id} className="chip !py-1 text-xs">
          <MapPin size={12} className="text-[var(--pink)]" />
          <span className="max-w-[180px] truncate">{s.name}</span>
          <button type="button" onClick={() => onRemoveStation(s.id)} aria-label="Etiketi kaldır" className="-mr-1">
            <X size={12} />
          </button>
        </span>
      ))}
      {brands.map((b) => (
        <span key={b.id} className="chip !py-1 text-xs">
          <Building2 size={12} className="text-[var(--pink)]" />
          {b.name}
          <button type="button" onClick={() => onRemoveBrand(b.id)} aria-label="Etiketi kaldır" className="-mr-1">
            <X size={12} />
          </button>
        </span>
      ))}
    </div>
  );
}

/** İstasyon / firma etiketleme penceresi. En fazla 3 istasyon + 3 firma. */
export function TagPicker({
  open,
  onClose,
  stations,
  brands,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  stations: StationTag[];
  brands: BrandTag[];
  onChange: (next: { stations: StationTag[]; brands: BrandTag[] }) => void;
}) {
  const [q, setQ] = useState("");
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [result, setResult] = useState<{ stations: StationTag[]; brands: BrandTag[] } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    if (!term && !geo) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      const p = new URLSearchParams();
      if (term) p.set("q", term);
      if (geo) {
        p.set("lat", String(geo.lat));
        p.set("lng", String(geo.lng));
      }
      fetch(`/api/social/tags?${p}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setResult({ stations: d.stations ?? [], brands: d.brands ?? [] }))
        .catch(() => undefined)
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, geo, open]);

  function locate() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGeo({ lat: p.coords.latitude, lng: p.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 8000, maximumAge: 120_000 },
    );
  }

  const hasStation = (id: number) => stations.some((s) => s.id === id);
  const hasBrand = (id: string) => brands.some((b) => b.id === id);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="Etiketle"
      title="İstasyon ya da firma ekle"
      description="Gönderin istasyonun topluluk sayfasında ve firmanın akışında görünür."
      footer={
        <button type="button" onClick={onClose} className="btn btn-primary mb-3 w-full sm:mb-0">
          Tamam ({stations.length + brands.length})
        </button>
      }
    >
      <div className="flex gap-2">
        <div className="search-wrap flex-1">
          <Search size={16} />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="İstasyon adı ya da firma (ör. ZES, Eşarj)"
            className="field"
          />
        </div>
        <button type="button" onClick={locate} className="btn btn-ghost btn-icon" aria-label="Yakınımdaki istasyonlar" title="Yakınımdakiler">
          {locating ? <Loader2 size={16} className="animate-spin" /> : <LocateFixed size={16} />}
        </button>
      </div>

      <TagChips
        stations={stations}
        brands={brands}
        onRemoveStation={(id) => onChange({ stations: stations.filter((s) => s.id !== id), brands })}
        onRemoveBrand={(id) => onChange({ stations, brands: brands.filter((b) => b.id !== id) })}
      />

      {loading ? <p className="mt-4 text-sm text-[var(--muted)]">Aranıyor…</p> : null}
      {!result && !loading ? (
        <p className="mt-6 text-center text-sm text-[var(--muted)]">
          Aramaya başla ya da konum düğmesiyle yakındaki istasyonları listele.
        </p>
      ) : null}
      {result ? (
        <div className="mt-4 space-y-4">
          {result.brands.length ? (
            <div>
              <p className="eyebrow mb-1.5">Firmalar</p>
              {result.brands.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  disabled={!hasBrand(b.id) && brands.length >= 3}
                  onClick={() =>
                    onChange({
                      stations,
                      brands: hasBrand(b.id) ? brands.filter((x) => x.id !== b.id) : [...brands, b],
                    })
                  }
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-2 text-left text-sm hover:bg-[var(--surface-hover)] disabled:opacity-40"
                >
                  <Building2 size={15} className="text-[var(--pink)]" />
                  <span className="flex-1 font-semibold">{b.name}</span>
                  {hasBrand(b.id) ? <span className="badge badge-pink">Seçili</span> : null}
                </button>
              ))}
            </div>
          ) : null}
          <div>
            <p className="eyebrow mb-1.5">İstasyonlar</p>
            {result.stations.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">İstasyon bulunamadı.</p>
            ) : (
              result.stations.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  disabled={!hasStation(s.id) && stations.length >= 3}
                  onClick={() =>
                    onChange({
                      brands,
                      stations: hasStation(s.id) ? stations.filter((x) => x.id !== s.id) : [...stations, s],
                    })
                  }
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-2 py-2 text-left text-sm hover:bg-[var(--surface-hover)] disabled:opacity-40"
                >
                  <MapPin size={15} className="shrink-0 text-[var(--pink)]" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.name}</span>
                    {s.brand ? <span className="block truncate text-xs text-[var(--muted)]">{s.brand}</span> : null}
                  </span>
                  {hasStation(s.id) ? <span className="badge badge-pink">Seçili</span> : null}
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
