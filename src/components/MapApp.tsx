"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Building2,
  Car,
  ChevronDown,
  Leaf,
  LogOut,
  MapPin,
  Route as RouteIcon,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
} from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { BrandMark } from "@/components/BrandMark";
import { MobileDock } from "@/components/MobileDock";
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
    <div className="grid h-full place-items-center bg-[var(--bg)] text-sm text-[var(--muted)]">
      <span className="flex items-center gap-2">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-[var(--teal)]" />
        Harita hazırlanıyor
      </span>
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

  // Ana sayfadan derin bağlantılar: /map?plan=1 rota planlayıcıyı, ?routes=1 kayıtlı rotaları açar
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("plan") !== "1" && sp.get("routes") !== "1") return;
    const handle = window.setTimeout(() => {
      if (sp.get("plan") === "1") setRouteOpen(true);
      if (sp.get("routes") === "1") setSavedRoutesOpen(true);
      window.history.replaceState(null, "", "/map");
    }, 0);
    return () => window.clearTimeout(handle);
  }, []);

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

  // /map?sharedRoute=POST_ID: ST Sosyal'de paylaşılan rotayı haritada aç
  useEffect(() => {
    const postId = new URLSearchParams(window.location.search).get("sharedRoute");
    if (!postId) return;
    let cancelled = false;
    void fetch(`/api/social/posts/${encodeURIComponent(postId)}/route-plan`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { plan?: RoutePlan } | null) => {
        if (cancelled) return;
        window.history.replaceState(null, "", "/map");
        if (!d?.plan) return;
        setRoutePlan(d.plan);
        setRouteOpen(true);
        setSheetCollapsed(false);
        setSelected(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // /map?station=ID derin bağlantısı (ST Sosyal etiketleri): liste gelince bir kez seç
  const deepLinkHandled = useRef(false);
  useEffect(() => {
    if (deepLinkHandled.current || !stations.length) return;
    const id = Number(new URLSearchParams(window.location.search).get("station"));
    deepLinkHandled.current = true;
    if (!Number.isFinite(id) || id <= 0) return;
    const hit = stations.find((s) => s.id === id);
    if (hit) {
      // Seçim, harita listesi yüklendikten sonraki ilk karede yapılır
      requestAnimationFrame(() => selectStation(hit));
    }
  }, [stations, selectStation]);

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
    window.dispatchEvent(new Event("st-auth-changed"));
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

  const initial = user?.name.trim().charAt(0).toLocaleUpperCase("tr-TR") ?? "";
  const sheetExpanded = (routeOpen || Boolean(selected)) && !sheetCollapsed;
  const dockHidden = driving || sheetExpanded;
  const countLabel = loading
    ? "Yükleniyor"
    : `${stations.length.toLocaleString("tr-TR")} istasyon`;

  function toggleRoute() {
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
  }

  const accountMenu = accountOpen && user && (
    <>
      <button
        type="button"
        aria-label="Menüyü kapat"
        className="fixed inset-0 z-[1190] cursor-default"
        onClick={() => setAccountOpen(false)}
      />
      <div className="glass-strong animate-rise absolute right-0 top-[calc(100%+8px)] z-[1200] w-64 rounded-[20px] p-2">
        <div className="flex items-center gap-3 px-2.5 py-2">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
            style={{ background: "var(--grad)" }}
          >
            {initial}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-[var(--muted)]">{user.email}</p>
          </div>
        </div>
        <div className="my-1.5 h-px bg-[var(--line)]" />
        {[
          {
            label: "Rotalarım",
            icon: Bookmark,
            onClick: () => setSavedRoutesOpen(true),
          },
          {
            label: "Araçlarım",
            icon: Car,
            onClick: () => setVehiclesOpen(true),
          },
          {
            label: "Ayarlar",
            icon: Settings,
            onClick: () => setSettingsOpen(true),
          },
        ].map(({ label, icon: Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={() => {
              setAccountOpen(false);
              onClick();
            }}
            className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm text-[var(--ink-2)] transition hover:bg-black/[0.06] hover:text-[var(--ink)]"
          >
            <Icon size={17} className="text-[var(--muted)]" />
            {label}
          </button>
        ))}
        <div className="my-1.5 h-px bg-[var(--line)]" />
        <button
          type="button"
          onClick={() => {
            setAccountOpen(false);
            void logout();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left text-sm text-[var(--danger)] transition hover:bg-[var(--danger-soft)]"
        >
          <LogOut size={17} />
          Çıkış yap
        </button>
      </div>
    </>
  );

  const accountButton = user ? (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setAccountOpen((v) => !v);
          setFiltersOpen(false);
        }}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold text-white shadow-[0_0_0_2px_#fff,0_0_0_3px_rgba(20,22,26,0.12)] transition active:scale-95"
        style={{ background: "var(--grad)" }}
        aria-label="Hesap"
        aria-expanded={accountOpen}
      >
        {initial}
      </button>
      {accountMenu}
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setAuthOpen(true)}
      className="btn btn-white btn-sm"
    >
      Giriş
    </button>
  );

  const filterChips = (
    <>
      <button
        type="button"
        data-active={availableOnly}
        onClick={() => setAvailableOnly((v) => !v)}
        className="chip"
      >
        <span className={`h-2 w-2 rounded-full ${availableOnly ? "bg-[#041021]" : "bg-[var(--teal)]"}`} />
        Müsait
      </button>
      <button
        type="button"
        data-active={greenOnly}
        onClick={() => setGreenOnly((v) => !v)}
        className="chip"
      >
        <Leaf size={14} />
        Yeşil enerji
      </button>
      <label className="chip relative cursor-pointer pr-8" data-active={Boolean(brand)}>
        <Building2 size={14} />
        <span className="max-w-[9rem] truncate">{brand || "Tüm firmalar"}</span>
        <ChevronDown size={14} className="absolute right-3" />
        <select
          value={brand}
          onChange={(e) => setBrand(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label="Firma seç"
        >
          <option value="">Tüm firmalar</option>
          {brands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </label>
      {favoriteBrands.length > 0 && !brand && (
        <span className="chip pointer-events-none border-[rgba(183,119,15,0.3)] text-[var(--amber)]">
          <Star size={13} fill="currentColor" />
          {favoriteBrands.length} favori firma
        </span>
      )}
    </>
  );

  return (
    <div className="app-shell relative flex flex-col overflow-hidden bg-[var(--bg)]">
      {/* ───────── MOBİL ÜST ───────── */}
      <header
        className={`pointer-events-none absolute inset-x-0 top-0 z-[1000] top-safe px-3 md:hidden ${
          driving ? "hidden" : ""
        }`}
      >
        <div className="pointer-events-auto glass-strong flex h-14 items-center gap-2 rounded-[20px] pl-2 pr-2">
          <Link href="/" aria-label="Ana sayfa" className="grid h-10 w-10 shrink-0 place-items-center">
            <BrandMark size="sm" markOnly />
          </Link>
          <div className="search-wrap min-w-0 flex-1">
            <Search size={17} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="İstasyon veya firma ara"
              className="field h-10 rounded-xl border-transparent bg-black/[0.05] text-[14px]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setFiltersOpen((v) => !v);
              setAccountOpen(false);
            }}
            className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-xl transition ${
              filtersOpen ? "bg-white text-white" : "bg-black/[0.05] text-[var(--ink)]"
            }`}
            aria-label="Filtreler"
          >
            <SlidersHorizontal size={18} />
            {activeFilterCount > 0 && (
              <span
                className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-bold text-white"
                style={{ background: "var(--grad)" }}
              >
                {activeFilterCount}
              </span>
            )}
          </button>
          {accountButton}
        </div>

        <div className="no-scrollbar pointer-events-auto -mx-3 mt-2 flex gap-2 overflow-x-auto px-3 pb-1">
          <button
            type="button"
            onClick={toggleRoute}
            className={`chip shrink-0 ${routeOpen ? "" : "border-transparent text-white"}`}
            style={routeOpen ? undefined : { background: "var(--grad)" }}
            data-active={routeOpen}
          >
            <RouteIcon size={14} strokeWidth={2.4} />
            {routeOpen ? "Rotayı kapat" : "Rota planla"}
          </button>
          {filtersOpen ? (
            filterChips
          ) : (
            <>
              {user && (
                <button
                  type="button"
                  onClick={() => setSavedRoutesOpen(true)}
                  className="chip glass shrink-0"
                >
                  <Bookmark size={14} />
                  Rotalarım
                </button>
              )}
              <span className="chip glass pointer-events-none shrink-0 text-[var(--muted)]">
                <MapPin size={13} />
                <span className="num">{countLabel}</span>
              </span>
            </>
          )}
        </div>
      </header>

      {/* ───────── MASAÜSTÜ ÜST ───────── */}
      <header
        className={`pointer-events-none absolute inset-x-0 top-0 z-[1000] hidden p-4 md:block ${
          driving ? "md:hidden" : ""
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="pointer-events-auto glass-strong flex h-[60px] w-[400px] shrink-0 items-center gap-3 rounded-[20px] pl-4 pr-2">
            <Link href="/" className="shrink-0" aria-label="Ana sayfa">
              <BrandMark size="sm" />
            </Link>
            <div className="search-wrap min-w-0 flex-1">
              <Search size={16} />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ara…"
                className="field h-11 rounded-[14px] border-transparent bg-black/[0.05] text-[14px]"
              />
            </div>
          </div>

          <div className="pointer-events-auto glass-strong no-scrollbar flex h-[60px] min-w-0 flex-1 items-center gap-2 overflow-x-auto rounded-[20px] px-3">
            {filterChips}
            <span className="ml-auto shrink-0 pl-2 text-xs text-[var(--muted)]">
              <span className="num text-[var(--ink)]">
                {loading ? "…" : stations.length.toLocaleString("tr-TR")}
              </span>
              {!loading && (
                <span className="num"> / {total.toLocaleString("tr-TR")}</span>
              )}
            </span>
          </div>

          <div className="pointer-events-auto glass-strong flex h-[60px] shrink-0 items-center gap-2 rounded-[20px] px-2.5">
            <button
              type="button"
              onClick={toggleRoute}
              className={`btn btn-sm ${routeOpen ? "btn-white" : "btn-primary"}`}
            >
              <RouteIcon size={16} strokeWidth={2.4} />
              {routeOpen ? "Rotayı kapat" : "Rota planla"}
            </button>
            {user && (
              <button
                type="button"
                onClick={() => setSavedRoutesOpen(true)}
                className="btn btn-quiet btn-sm btn-icon"
                aria-label="Rotalarım"
                title="Rotalarım"
              >
                <Bookmark size={18} />
              </button>
            )}
            {accountButton}
          </div>
        </div>
      </header>

      <main
        className="app-shell relative flex-1 overflow-hidden"
        data-right-panel={Boolean(selected) && !driving}
      >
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

        {/* Üst kenar karartma: cam başlık okunur kalsın */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] h-40 bg-gradient-to-b from-[rgba(245,244,241,0.7)] to-transparent" />

        {loading && (
          <div className="pointer-events-none absolute left-1/2 top-[8.5rem] z-[1050] -translate-x-1/2 md:top-24">
            <div className="glass-strong flex items-center gap-2 rounded-full px-3.5 py-2 text-xs text-[var(--ink-2)]">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/20 border-t-[var(--teal)]" />
              İstasyonlar yükleniyor
            </div>
          </div>
        )}

        {error && (
          <div className="absolute left-1/2 top-[8.5rem] z-[1100] w-[min(92vw,28rem)] -translate-x-1/2 md:top-24">
            <div className="notice notice-error glass-strong">{error}</div>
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
          defaultStrategy={userSettings?.routeStrategy ?? "auto"}
          defaultSocketFilter={userSettings?.socketFilter ?? "any"}
          favoriteBrands={favoriteBrands}
          onSaveRoute={user ? (plan) => saveRoute(plan) : undefined}
          onRequireAuth={() => setAuthOpen(true)}
          onOpenVehicles={() => setVehiclesOpen(true)}
          onToggleSheetCollapsed={() => setSheetCollapsed((v) => !v)}
          onClose={() => setRouteOpen(false)}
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

      <MobileDock hidden={dockHidden} />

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
