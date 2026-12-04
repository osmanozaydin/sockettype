"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AuthModal } from "@/components/AuthModal";
import { BrandMark } from "@/components/BrandMark";
import {
  RoutePlannerPanel,
  type RoutePreset,
} from "@/components/RoutePlannerPanel";
import { SavedRoutesPanel } from "@/components/SavedRoutesPanel";
import { SettingsPanel } from "@/components/SettingsPanel";
import { StationDetailPanel } from "@/components/StationDetailPanel";
import { VehiclesModal } from "@/components/VehiclesModal";
import type { NavFrame } from "@/lib/navigation";
import type {
  AuthUser,
  BrandItem,
  RoutePlan,
  StationDetail,
  StationSummary,
  UserSettings,
  UserVehicle,
} from "@/lib/types";

const StationMap = dynamic(() => import("@/components/StationMap"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-[var(--muted)]">
      Harita hazırlanıyor...
    </div>
  ),
});

type StationsResponse = {
  count: number;
  total: number;
  brands: string[];
  stations: StationSummary[];
  source: string;
};

export function MapApp() {
  const [stations, setStations] = useState<StationSummary[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [brand, setBrand] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [greenOnly, setGreenOnly] = useState(false);

  const [selected, setSelected] = useState<StationSummary | null>(null);
  const [detail, setDetail] = useState<StationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [favorites, setFavorites] = useState<number[]>([]);
  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [vehiclesOpen, setVehiclesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savedRoutesOpen, setSavedRoutesOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [routePlan, setRoutePlan] = useState<RoutePlan | null>(null);
  const [routePreset, setRoutePreset] = useState<RoutePreset | null>(null);
  const [driving, setDriving] = useState(false);
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [navFrame, setNavFrame] = useState<NavFrame | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [focusedStopId, setFocusedStopId] = useState<number | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [favoriteBrands, setFavoriteBrands] = useState<BrandItem[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const routePresetKey = useRef(0);
  const didLocate = useRef(false);

  const activeFilterCount =
    (brand ? 1 : 0) +
    (availableOnly ? 1 : 0) +
    (greenOnly ? 1 : 0) +
    (favoriteBrands.length ? 1 : 0);

  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (brand) params.set("brand", brand);
    if (availableOnly) params.set("available", "true");
    if (greenOnly) params.set("green", "EVET");
    if (!brand && favoriteBrands.length) {
      params.set("brands", favoriteBrands.map((b) => b.name).join(","));
    }
    return params.toString();
  }, [q, brand, availableOnly, greenOnly, favoriteBrands]);

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/stations${queryString ? `?${queryString}` : ""}`);
      const data = (await res.json()) as StationsResponse & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "İstasyonlar alınamadı");
        return;
      }
      setStations(data.stations);
      setBrands(data.brands);
      setTotal(data.total);
    } catch {
      setError("Harita verisi yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  const loadVehicles = useCallback(async () => {
    const res = await fetch("/api/vehicles");
    if (!res.ok) {
      setVehicles([]);
      return;
    }
    const data = await res.json();
    setVehicles(data.vehicles ?? []);
  }, []);

  const loadUserExtras = useCallback(async () => {
    const [fav, settingsRes, brandFavRes] = await Promise.all([
      fetch("/api/favorites"),
      fetch("/api/settings"),
      fetch("/api/favorite-brands"),
    ]);
    if (fav.ok) {
      const favData = await fav.json();
      setFavorites(favData.stationIds ?? []);
    }
    if (settingsRes.ok) {
      const data = await settingsRes.json();
      setUserSettings(data.settings ?? null);
    }
    if (brandFavRes.ok) {
      const data = await brandFavRes.json();
      setFavoriteBrands(data.brands ?? []);
    }
    await loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      void loadStations();
    }, 250);
    return () => window.clearTimeout(handle);
  }, [loadStations]);

  useEffect(() => {
    void (async () => {
      const me = await fetch("/api/auth/me");
      const meData = await me.json();
      setUser(meData.user ?? null);
      if (meData.user) {
        await loadUserExtras();
      }
    })();
  }, [loadUserExtras]);

  useEffect(() => {
    if (didLocate.current) return;
    if (!navigator.geolocation) return;
    didLocate.current = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {},
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }, []);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }

    let cancelled = false;
    setDetailLoading(true);
    void (async () => {
      try {
        const res = await fetch(`/api/stations/${selected.id}`);
        const data = await res.json();
        if (cancelled || !res.ok) return;
        setDetail(data);
        if (
          Number.isFinite(data.lat) &&
          Number.isFinite(data.lng) &&
          (data.lat !== selected.lat || data.lng !== selected.lng)
        ) {
          setSelected((prev) =>
            prev && prev.id === selected.id
              ? { ...prev, lat: data.lat, lng: data.lng }
              : prev,
          );
          setStations((prev) =>
            prev.map((s) =>
              s.id === selected.id ? { ...s, lat: data.lat, lng: data.lng } : s,
            ),
          );
        }
      } finally {
        if (!cancelled) setDetailLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const selectStation = useCallback((station: StationSummary) => {
    setSelected(station);
    setSheetCollapsed(false);
    setFiltersOpen(false);
    setAccountOpen(false);
  }, []);

  const selectStationById = useCallback(
    (stationId: number) => {
      setFocusedStopId(stationId);
      const fromList = stations.find((s) => s.id === stationId);
      if (fromList) {
        selectStation(fromList);
        return;
      }
      const fromPlan = routePlan?.stops.find((s) => s.stationId === stationId);
      if (!fromPlan) return;
      selectStation({
        id: fromPlan.stationId,
        lat: fromPlan.lat,
        lng: fromPlan.lng,
        brand: fromPlan.brand,
        title: fromPlan.title,
        green: "HAYIR",
        sockets: [],
        available: fromPlan.available,
      });
    },
    [stations, routePlan, selectStation],
  );

  const goToStation = useCallback(
    (station: StationSummary, stationDetail: StationDetail | null) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      routePresetKey.current += 1;
      setRoutePreset({
        key: routePresetKey.current,
        place: {
          lat: stationDetail?.lat ?? station.lat,
          lng: stationDetail?.lng ?? station.lng,
          label: stationDetail?.title ?? station.title,
        },
      });
      setRouteOpen(true);
      setSheetCollapsed(false);
      setSelected(null);
      setFiltersOpen(false);
      setAccountOpen(false);
      if (vehicles.length === 0) {
        setVehiclesOpen(true);
      }
    },
    [user, vehicles.length],
  );

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setFavorites([]);
    setVehicles([]);
    setFavoriteBrands([]);
    setUserSettings(null);
    setRoutePlan(null);
    setDriving(false);
    setSheetCollapsed(false);
    setRouteOpen(false);
    setSettingsOpen(false);
    setSavedRoutesOpen(false);
  }

  async function saveRoute(plan: RoutePlan) {
    const title = `${plan.origin.label} → ${plan.destination.label}`.slice(
      0,
      120,
    );
    const res = await fetch("/api/saved-routes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        originLabel: plan.origin.label,
        originLat: plan.origin.lat,
        originLng: plan.origin.lng,
        destinationLabel: plan.destination.label,
        destinationLat: plan.destination.lat,
        destinationLng: plan.destination.lng,
        plan,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      throw new Error(data.error ?? "Kaydedilemedi");
    }
  }

  async function toggleFavorite() {
    if (!selected || !user) return;
    const isFav = favorites.includes(selected.id);
    const res = await fetch("/api/favorites", {
      method: isFav ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stationId: selected.id }),
    });
    if (!res.ok) return;
    setFavorites((prev) =>
      isFav ? prev.filter((id) => id !== selected.id) : [...prev, selected.id],
    );
  }

  return (
    <div className="app-shell relative flex flex-col">
      <header
        className={`pointer-events-none absolute inset-x-0 top-0 z-[1000] top-safe px-3 pb-2 md:p-4 ${
          driving ? "max-md:hidden" : ""
        }`}
      >
        {/* MOBİL HEADER */}
        <div className="pointer-events-auto mx-auto max-w-[1400px] rounded-2xl border border-[var(--line)] bg-[rgba(255,255,255,0.94)] shadow-[var(--map-shadow)] backdrop-blur md:hidden">
          <div className="flex items-center gap-2 p-2.5">
            <Link href="/" className="mr-auto">
              <BrandMark size="sm" />
            </Link>
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  setAuthOpen(true);
                  return;
                }
                setRouteOpen((v) => {
                  const next = !v;
                  if (next) setSheetCollapsed(false);
                  return next;
                });
                setSelected(null);
                setFiltersOpen(false);
                setAccountOpen(false);
              }}
              className={`shrink-0 rounded-xl px-3 py-2 text-sm font-semibold ${
                routeOpen
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--line)]"
              }`}
            >
              Rota
            </button>
            <button
              type="button"
              onClick={() => {
                setFiltersOpen((v) => !v);
                setAccountOpen(false);
              }}
              className={`relative shrink-0 rounded-xl border px-3 py-2 text-sm font-semibold ${
                filtersOpen
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  : "border-[var(--line)]"
              }`}
            >
              Filtre
              {activeFilterCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--accent)] px-1 text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((v) => !v);
                  setFiltersOpen(false);
                }}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[var(--line)] text-sm font-bold"
                aria-label="Hesap"
              >
                {user.name.trim().charAt(0).toLocaleUpperCase("tr-TR")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="shrink-0 rounded-xl bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white"
              >
                Giriş
              </button>
            )}
          </div>

          <div className="border-t border-[var(--line)] px-2.5 pt-2 pb-2.5">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="İstasyon veya marka ara"
              className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2"
            />
            {filtersOpen && (
              <div className="mt-2 grid gap-2">
                <select
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none ring-[var(--accent)] focus:ring-2"
                >
                  <option value="">Tüm markalar</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={availableOnly}
                      onChange={(e) => setAvailableOnly(e.target.checked)}
                    />
                    Müsait
                  </label>
                  <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm">
                    <input
                      type="checkbox"
                      checked={greenOnly}
                      onChange={(e) => setGreenOnly(e.target.checked)}
                    />
                    Yeşil
                  </label>
                </div>
              </div>
            )}
          </div>

          {accountOpen && user && (
            <div className="border-t border-[var(--line)] p-2.5">
              <p className="mb-2 truncate px-1 text-sm font-medium">{user.name}</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSettingsOpen(true);
                    setAccountOpen(false);
                  }}
                  className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm font-semibold"
                >
                  Ayarlar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavedRoutesOpen(true);
                    setAccountOpen(false);
                  }}
                  className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm font-semibold"
                >
                  Rotalarım
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    void logout();
                  }}
                  className="rounded-xl border border-[var(--line)] px-3 py-2.5 text-sm font-semibold text-[var(--danger)]"
                >
                  Çıkış
                </button>
              </div>
            </div>
          )}
        </div>

        {/* MASAÜSTÜ HEADER */}
        <div className="pointer-events-auto mx-auto hidden w-full max-w-[1400px] rounded-3xl border border-[var(--line)] bg-[rgba(255,255,255,0.94)] p-3 shadow-[var(--map-shadow)] backdrop-blur lg:p-4 md:block">
          <div className="flex min-w-0 items-center gap-2 lg:gap-3">
            <Link href="/" className="shrink-0">
              <BrandMark size="md" />
            </Link>

            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="İstasyon veya marka ara"
              className="h-10 min-w-0 flex-1 rounded-2xl border border-[var(--line)] bg-white px-3 text-sm outline-none ring-[var(--accent)] focus:ring-2 lg:h-11 lg:px-4"
            />

            <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
              <div className="rounded-2xl bg-[var(--accent-soft)] px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap text-[var(--accent-strong)] lg:px-3 lg:text-xs">
                {loading
                  ? "Yükleniyor..."
                  : `${stations.length.toLocaleString("tr-TR")} / ${total.toLocaleString("tr-TR")}`}
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setAuthOpen(true);
                    return;
                  }
                  setRouteOpen((v) => {
                    const next = !v;
                    if (next) setSheetCollapsed(false);
                    return next;
                  });
                  setSelected(null);
                }}
                className={`rounded-2xl px-2.5 py-2 text-sm font-semibold lg:px-3 ${
                  routeOpen
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--line)] hover:bg-[var(--bg)]"
                }`}
              >
                Rota
              </button>

              {user ? (
                <>
                  <button
                    type="button"
                    onClick={() => setSavedRoutesOpen(true)}
                    className="rounded-2xl border border-[var(--line)] px-2.5 py-2 text-sm font-semibold hover:bg-[var(--bg)] lg:px-3"
                  >
                    Rotalarım
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="rounded-2xl border border-[var(--line)] px-2.5 py-2 text-sm font-semibold hover:bg-[var(--bg)] lg:px-3"
                  >
                    Ayarlar
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="rounded-2xl border border-[var(--line)] px-2.5 py-2 text-sm font-semibold hover:bg-[var(--bg)] lg:px-3"
                  >
                    Çıkış
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="rounded-2xl bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-strong)] lg:px-4"
                >
                  Giriş
                </button>
              )}
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-2">
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="h-9 w-44 max-w-full rounded-2xl border border-[var(--line)] bg-white px-3 text-sm outline-none ring-[var(--accent)] focus:ring-2"
            >
              <option value="">Tüm markalar</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <label className="flex h-9 items-center gap-2 rounded-2xl border border-[var(--line)] bg-white px-3 text-sm">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
              />
              Müsait
            </label>
            <label className="flex h-9 items-center gap-2 rounded-2xl border border-[var(--line)] bg-white px-3 text-sm">
              <input
                type="checkbox"
                checked={greenOnly}
                onChange={(e) => setGreenOnly(e.target.checked)}
              />
              Yeşil
            </label>
          </div>
        </div>
      </header>

      <main className="app-shell relative flex-1 overflow-hidden">
        <div className="absolute inset-0">
          <StationMap
            stations={stations}
            selectedId={selected?.id ?? null}
            onSelect={selectStation}
            routePlan={routePlan}
            driving={driving}
            focusedStopId={focusedStopId}
            onSelectStop={selectStationById}
            onNavFrame={setNavFrame}
            onGpsError={setGpsError}
            userCoords={userCoords}
            focusNearby={Boolean(userCoords)}
            mapTapEnabled={routeOpen || Boolean(selected)}
            onMapClick={() => {
              if (!(routeOpen || selected)) return;
              if (window.matchMedia("(min-width: 768px)").matches) return;
              setSheetCollapsed((v) => !v);
            }}
          />
        </div>

        {error && (
          <div className="absolute top-[7.5rem] left-1/2 z-[1100] w-[min(92vw,28rem)] -translate-x-1/2 rounded-2xl bg-[#fff1eb] px-4 py-2 text-sm text-[var(--danger)] shadow md:top-40">
            {error}
          </div>
        )}

        <RoutePlannerPanel
          open={routeOpen}
          userLoggedIn={Boolean(user)}
          vehicles={vehicles}
          plan={routePlan}
          driving={driving}
          sheetCollapsed={sheetCollapsed}
          showCollapsedPeek={!selected}
          navFrame={navFrame}
          gpsError={gpsError}
          presetDestination={routePreset}
          focusedStopId={focusedStopId}
          onFocusStop={selectStationById}
          defaultEndSoc={userSettings?.defaultEndSoc ?? 20}
          defaultChargeTargetSoc={userSettings?.chargeTargetSoc ?? 80}
          favoriteBrands={favoriteBrands}
          onSaveRoute={user ? (plan) => saveRoute(plan) : undefined}
          onRequireAuth={() => setAuthOpen(true)}
          onOpenVehicles={() => setVehiclesOpen(true)}
          onToggleSheetCollapsed={() => setSheetCollapsed((v) => !v)}
          onPlanReady={(plan) => {
            setRoutePlan(plan);
            setFocusedStopId(null);
          }}
          onClearPlan={() => {
            setRoutePlan(null);
            setDriving(false);
            setSheetCollapsed(false);
            setNavFrame(null);
            setGpsError(null);
            setFocusedStopId(null);
          }}
          onStartDriving={() => {
            setDriving(true);
            setSheetCollapsed(false);
            setSelected(null);
            setFocusedStopId(null);
            setGpsError(null);
          }}
          onStopDriving={() => {
            setDriving(false);
            setSheetCollapsed(false);
            setNavFrame(null);
            setGpsError(null);
          }}
        />

        <StationDetailPanel
          station={selected}
          detail={detail}
          loading={detailLoading}
          user={user}
          isFavorite={selected ? favorites.includes(selected.id) : false}
          sheetCollapsed={sheetCollapsed}
          onClose={() => {
            setSelected(null);
            setSheetCollapsed(false);
          }}
          onToggleSheetCollapsed={() => setSheetCollapsed((v) => !v)}
          onToggleFavorite={() => void toggleFavorite()}
          onRequireAuth={() => setAuthOpen(true)}
          onGo={goToStation}
        />
      </main>

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u, mode) => {
          setUser(u);
          void loadUserExtras();
          if (mode === "register") {
            setVehiclesOpen(true);
          }
        }}
      />

      <VehiclesModal
        open={vehiclesOpen}
        onClose={() => {
          setVehiclesOpen(false);
          void loadVehicles();
        }}
      />

      {user ? (
        <SettingsPanel
          open={settingsOpen}
          user={user}
          onClose={() => setSettingsOpen(false)}
          onUserUpdated={setUser}
          onOpenVehicles={() => setVehiclesOpen(true)}
          onFavoriteBrandsChanged={(brands) => {
            setFavoriteBrands(brands);
            setSettingsOpen(false);
          }}
          onSettingsChanged={setUserSettings}
        />
      ) : null}

      <SavedRoutesPanel
        open={savedRoutesOpen}
        onClose={() => setSavedRoutesOpen(false)}
        onOpenRoute={(plan) => {
          setRoutePlan(plan);
          setRouteOpen(true);
          setSheetCollapsed(false);
          setSelected(null);
          setDriving(false);
        }}
      />
    </div>
  );
}
