import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ElementRef,
} from "react";
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Region } from "react-native-maps";
import { api } from "@/src/api/client";
import type {
  BrandItem,
  RoutePlan,
  RoutePreset,
  StationDetail,
  StationSummary,
  UserSettings,
  UserVehicle,
} from "@/src/api/types";
import { RouteSheet } from "@/src/components/RouteSheet";
import {
  StationMapView,
  type StationMapHandle,
} from "@/src/components/StationMapView";
import { StationSheet } from "@/src/components/StationSheet";
import { VehiclesSheet } from "@/src/components/VehiclesSheet";
import { useAuth } from "@/src/context/AuthContext";
import { useRouteBridge } from "@/src/context/RouteBridgeContext";
import {
  buildRouteMetrics,
  frameFromGps,
  type NavFrame,
} from "@/src/lib/navigation";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

const TURKEY: Region = {
  latitude: 39.0,
  longitude: 35.2,
  latitudeDelta: 8,
  longitudeDelta: 10,
};

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, favorites, toggleFavorite } = useAuth();
  const { consumePending } = useRouteBridge();
  const mapRef = useRef<StationMapHandle>(null);
  const searchRef = useRef<ElementRef<typeof TextInput>>(null);
  const progressRef = useRef(0);
  const routePresetKey = useRef(0);
  const routePlanRef = useRef<RoutePlan | null>(null);
  const drivingRef = useRef(false);

  const [stations, setStations] = useState<StationSummary[]>([]);
  const [brands, setBrands] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [region, setRegion] = useState<Region>(TURKEY);
  const [selected, setSelected] = useState<StationSummary | null>(null);
  const [detail, setDetail] = useState<StationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [favoriteBrands, setFavoriteBrands] = useState<BrandItem[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);

  const [vehicles, setVehicles] = useState<UserVehicle[]>([]);
  const [vehiclesOpen, setVehiclesOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [routePlan, setRoutePlan] = useState<RoutePlan | null>(null);
  const [routePreset, setRoutePreset] = useState<RoutePreset | null>(null);
  const [driving, setDriving] = useState(false);
  const [sheetCollapsed, setSheetCollapsed] = useState(false);
  const [navFrame, setNavFrame] = useState<NavFrame | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [focusedStopId, setFocusedStopId] = useState<number | null>(null);
  const [planImportKey, setPlanImportKey] = useState<number | null>(null);
  routePlanRef.current = routePlan;
  drivingRef.current = driving;
  const hasActiveRoute = Boolean(routePlan) || driving;
  // Plan/sürüş varken sheet asla tamamen kaybolmasın
  const routeSheetOpen = routeOpen || hasActiveRoute;

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getStations({
        q: q.trim() || undefined,
        available: availableOnly || undefined,
        brands:
          favoriteBrands.length > 0
            ? favoriteBrands.map((b) => b.name).join(",")
            : undefined,
      });
      setStations(data.stations);
      setBrands(data.brands);
    } catch (e) {
      setError(e instanceof Error ? e.message : "İstasyonlar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [q, availableOnly, favoriteBrands]);

  const loadVehicles = useCallback(async () => {
    if (!user) {
      setVehicles([]);
      return;
    }
    try {
      const data = await api.getVehicles();
      setVehicles(data.vehicles ?? []);
    } catch {
      setVehicles([]);
    }
  }, [user]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadStations();
    }, 250);
    return () => clearTimeout(t);
  }, [loadStations]);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  useFocusEffect(
    useCallback(() => {
      const pending = consumePending();
      if (pending?.plan) {
        setDriving(false);
        setNavFrame(null);
        setGpsError(null);
        setSelected(null);
        setFocusedStopId(null);
        setRoutePreset(null);
        setRoutePlan(pending.plan);
        setPlanImportKey(pending.key);
        setRouteOpen(true);
        setSheetCollapsed(false);
      } else if (routePlanRef.current || drivingRef.current) {
        // Ayarlar vb. tab'dan dönüşte rota/sürüş UI'sini geri getir
        setRouteOpen(true);
        if (drivingRef.current) {
          setSheetCollapsed(false);
          setSelected(null);
        }
      }

      void loadVehicles();

      if (!user) {
        setFavoriteBrands([]);
        setUserSettings(null);
        return;
      }
      void (async () => {
        try {
          const [favBrands, settings] = await Promise.all([
            api.getFavoriteBrands(),
            api.getSettings(),
          ]);
          setFavoriteBrands(favBrands.brands ?? []);
          setUserSettings(settings.settings ?? null);
        } catch {
          setFavoriteBrands([]);
        }
      })();
    }, [user, consumePending, loadVehicles]),
  );

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      if (routePlanRef.current) return;
      const next = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      setRegion({
        latitude: next.lat,
        longitude: next.lng,
        latitudeDelta: 0.25,
        longitudeDelta: 0.25,
      });
      mapRef.current?.animateTo(next.lat, next.lng, 0.25);
    })().catch(() => {});
  }, []);

  useEffect(() => {
    if (!selected) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setDetailLoading(true);
    void api
      .getStation(selected.id)
      .then((data) => {
        if (!cancelled) setDetail(data);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selected]);

  useEffect(() => {
    if (!driving || !routePlan?.coords?.length) {
      progressRef.current = 0;
      setNavFrame(null);
      setGpsError(null);
      return;
    }

    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;
    const plan = routePlan;
    const { coords, cumKm } = buildRouteMetrics(plan.coords);

    void (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (cancelled) return;
      if (status !== "granted") {
        setGpsError("Konum izni reddedildi. Sürüş için GPS izni gerekli.");
        return;
      }

      // İlk konumu hemen al — navigasyon kamerası boş beklemesin
      try {
        const first = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.BestForNavigation,
        });
        if (!cancelled) {
          const gps = {
            lat: first.coords.latitude,
            lng: first.coords.longitude,
          };
          const frame = frameFromGps({
            coords,
            cumKm,
            stops: plan.stops,
            gps,
            headingDeg: first.coords.heading,
            speedMps: first.coords.speed,
            accuracyM: first.coords.accuracy,
            previousProgressKm: progressRef.current,
          });
          progressRef.current = frame.progressKm;
          setNavFrame(frame);
          // iOS Apple Maps: zoom değil altitude ile yakınlaş
          mapRef.current?.animateCameraTo({
            lat: frame.position.lat,
            lng: frame.position.lng,
            heading: frame.bearing || frame.routeBearing || 0,
            altitude: 520,
            pitch: 48,
          });
        }
      } catch {
        // watch devam eder
      }

      sub = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 1200,
          distanceInterval: 5,
          mayShowUserSettingsDialog: true,
        },
        (pos) => {
          if (cancelled) return;
          const gps = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          const frame = frameFromGps({
            coords,
            cumKm,
            stops: plan.stops,
            gps,
            headingDeg: pos.coords.heading,
            speedMps: pos.coords.speed,
            accuracyM: pos.coords.accuracy,
            previousProgressKm: progressRef.current,
          });
          progressRef.current = frame.progressKm;
          setNavFrame(frame);
          setGpsError(null);
        },
      );
    })().catch(() => {
      if (!cancelled) setGpsError("GPS konumu alınamıyor.");
    });

    return () => {
      cancelled = true;
      sub?.remove();
    };
    // coords kimliği değişince yeniden bağlan; her render'da routePlan objesi yetmez
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [driving, routePlan?.coords, routePlan?.stops]);

  const selectStation = useCallback((station: StationSummary) => {
    Keyboard.dismiss();
    searchRef.current?.blur();
    setSelected(station);
    // Aktif rota/sürüş varken sheet'i öldürme — peek'e indir, istasyon detayı öne gelsin
    if (routePlanRef.current || drivingRef.current) {
      setRouteOpen(true);
      setSheetCollapsed(true);
    } else {
      setRouteOpen(false);
      setSheetCollapsed(false);
    }
    if (!drivingRef.current) {
      mapRef.current?.animateTo(station.lat, station.lng, 0.03);
    }
  }, []);

  const selectStationById = useCallback(
    (stationId: number) => {
      setFocusedStopId(stationId);
      // Sürüşte harita kamerasını bozmadan sadece odak + detay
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
        router.push("/auth");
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
      if (vehicles.length === 0) {
        setVehiclesOpen(true);
      }
    },
    [user, vehicles.length, router],
  );

  const recenter = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      mapRef.current?.animateTo(
        pos.coords.latitude,
        pos.coords.longitude,
        0.08,
      );
    } catch {
      // ignore
    }
  }, []);

  const countLabel = useMemo(() => {
    if (loading) return "Yükleniyor…";
    return `${stations.length.toLocaleString("tr-TR")} istasyon`;
  }, [loading, stations.length]);

  return (
    <View style={styles.root}>
      <StationMapView
        ref={mapRef}
        stations={stations}
        region={region}
        onRegionChangeComplete={setRegion}
        selectedId={selected?.id ?? null}
        onSelect={selectStation}
        routePlan={routePlan}
        driving={driving}
        navFrame={navFrame}
        focusedStopId={focusedStopId}
        hideStations={Boolean(routePlan) || driving}
        onMapPress={() => {
          if (!(routeSheetOpen || selected || hasActiveRoute)) return;
          Keyboard.dismiss();
          if (selected) {
            setSelected(null);
            setSheetCollapsed(false);
            return;
          }
          setSheetCollapsed((v) => !v);
        }}
      />

      {!driving ? (
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <View style={styles.card}>
            <View style={styles.brandRow}>
              <Image
                source={require("../../assets/logo-header.png")}
                style={styles.logo}
                resizeMode="contain"
                accessibilityLabel="SocketType"
              />
              <View style={styles.topActions}>
                <Pressable
                  style={[
                    styles.pillBtn,
                    (routeSheetOpen || hasActiveRoute) && styles.pillBtnActive,
                  ]}
                  onPress={() => {
                    if (!user) {
                      router.push("/auth");
                      return;
                    }
                    Keyboard.dismiss();
                    if (hasActiveRoute) {
                      // Aktif rotada pill = sheet aç/kapa (peek), planı silme
                      setSelected(null);
                      setRouteOpen(true);
                      setSheetCollapsed((v) => !v);
                      return;
                    }
                    setRouteOpen((v) => {
                      const next = !v;
                      if (next) {
                        setSelected(null);
                        setSheetCollapsed(false);
                      }
                      return next;
                    });
                  }}
                >
                  <Text
                    style={[
                      styles.pillText,
                      (routeSheetOpen || hasActiveRoute) &&
                        styles.pillTextActive,
                    ]}
                  >
                    Rota
                  </Text>
                </Pressable>
              </View>
            </View>
            <TextInput
              ref={searchRef}
              value={q}
              onChangeText={setQ}
              placeholder="İstasyon veya marka ara"
              placeholderTextColor={colors.muted}
              style={styles.search}
              returnKeyType="search"
              blurOnSubmit
              onSubmitEditing={() => Keyboard.dismiss()}
            />
            <View style={styles.filterRow}>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setAvailableOnly((v) => !v);
                }}
                style={[
                  styles.filterChip,
                  availableOnly && styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    availableOnly && styles.filterTextActive,
                  ]}
                >
                  Müsait
                </Text>
              </Pressable>
              <Text style={styles.count}>{countLabel}</Text>
              {brands.length > 0 ? (
                <Text style={styles.countMuted}>{brands.length} marka</Text>
              ) : null}
            </View>
          </View>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {!driving ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Konumuma git"
          style={[
            styles.locateBtn,
            {
              bottom:
                selected || routeOpen
                  ? glassTabClearance(insets, 12) + 300
                  : glassTabClearance(insets, 12),
            },
          ]}
          onPress={() => void recenter()}
        >
          {Platform.OS === "ios" ? (
            <BlurView
              intensity={48}
              tint="light"
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.locateFill]} />
          )}
          <Ionicons
            name="navigate"
            size={20}
            color={colors.accentStrong}
          />
        </Pressable>
      ) : null}

      {loading && stations.length === 0 ? (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}

      <RouteSheet
        open={routeSheetOpen}
        userLoggedIn={Boolean(user)}
        vehicles={vehicles}
        plan={routePlan}
        driving={driving}
        collapsed={sheetCollapsed}
        showCollapsedPeek={!selected}
        navFrame={navFrame}
        gpsError={gpsError}
        presetDestination={routePreset}
        focusedStopId={focusedStopId}
        planImportKey={planImportKey}
        onRequireAuth={() => router.push("/auth")}
        onOpenVehicles={() => setVehiclesOpen(true)}
        onToggleCollapsed={() => {
          setSelected(null);
          setSheetCollapsed((v) => !v);
        }}
        onPlanReady={(plan) => {
          setRoutePlan(plan);
          setRouteOpen(true);
          setSheetCollapsed(false);
          setFocusedStopId(null);
          setPlanImportKey(null);
        }}
        onClearPlan={() => {
          setRoutePlan(null);
          setDriving(false);
          setRouteOpen(true);
          setSheetCollapsed(false);
          setNavFrame(null);
          setGpsError(null);
          setFocusedStopId(null);
          setPlanImportKey(null);
          setSelected(null);
        }}
        onStartDriving={() => {
          setDriving(true);
          setRouteOpen(true);
          setSheetCollapsed(false);
          setSelected(null);
          setFocusedStopId(null);
          setGpsError(null);
        }}
        onStopDriving={() => {
          setDriving(false);
          setRouteOpen(true);
          setSheetCollapsed(false);
          setNavFrame(null);
          setGpsError(null);
        }}
        onFocusStop={selectStationById}
        defaultEndSoc={userSettings?.defaultEndSoc ?? 20}
        defaultChargeTargetSoc={userSettings?.chargeTargetSoc ?? 80}
        favoriteBrands={favoriteBrands}
        onSaveRoute={
          user
            ? async (plan) => {
                await api.saveRoute({
                  title: `${plan.origin.label} → ${plan.destination.label}`.slice(
                    0,
                    120,
                  ),
                  originLabel: plan.origin.label,
                  originLat: plan.origin.lat,
                  originLng: plan.origin.lng,
                  destinationLabel: plan.destination.label,
                  destinationLat: plan.destination.lat,
                  destinationLng: plan.destination.lng,
                  plan,
                });
              }
            : undefined
        }
        onClose={() => {
          // Aktif rota/sürüş: kapatma = peek; plansız: tamamen kapat
          if (hasActiveRoute) {
            setSelected(null);
            setRouteOpen(true);
            setSheetCollapsed(true);
            return;
          }
          setRouteOpen(false);
          setSheetCollapsed(false);
        }}
      />

      {selected ? (
        <StationSheet
          station={selected}
          detail={detail}
          loading={detailLoading}
          isFavorite={favorites.includes(selected.id)}
          loggedIn={Boolean(user)}
          collapsed={false}
          onClose={() => {
            setSelected(null);
            // Rota/sürüş varsa detay sheet'i geri aç
            if (routePlanRef.current || drivingRef.current) {
              setRouteOpen(true);
              setSheetCollapsed(false);
            } else {
              setSheetCollapsed(false);
            }
          }}
          onToggleCollapsed={() => {
            setSelected(null);
            if (routePlanRef.current || drivingRef.current) {
              setRouteOpen(true);
              setSheetCollapsed(false);
            }
          }}
          onToggleFavorite={() => void toggleFavorite(selected.id)}
          onRequireAuth={() => router.push("/auth")}
          onGo={goToStation}
        />
      ) : null}

      <VehiclesSheet
        open={vehiclesOpen}
        onClose={() => {
          setVehiclesOpen(false);
          void loadVehicles();
        }}
        onChanged={() => void loadVehicles()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    position: "absolute",
    top: 0,
    left: 12,
    right: 12,
  },
  card: {
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.96)",
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    shadowColor: "#12201A",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
    gap: 10,
    minHeight: 44,
  },
  logo: {
    width: 128,
    height: 42,
    marginLeft: -2,
  },
  topActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  pillBtn: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: "#fff",
  },
  pillBtnActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  pillText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  pillTextActive: { color: "#fff" },
  accountBtn: {
    minWidth: 40,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
    backgroundColor: colors.elevated,
  },
  accountText: { fontWeight: "700", color: colors.ink },
  search: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: "#fff",
  },
  filterRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: "#fff",
  },
  filterChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  filterText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  filterTextActive: { color: colors.accentStrong },
  count: { fontWeight: "700", color: colors.accentStrong, fontSize: 12 },
  countMuted: { color: colors.muted, fontSize: 12 },
  errorBox: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: "#FFF1EB",
    padding: 10,
  },
  errorText: { color: colors.danger, fontWeight: "600" },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(243,246,244,0.35)",
  },
  locateBtn: {
    position: "absolute",
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.55)",
    backgroundColor: "rgba(255,255,255,0.28)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#12201A",
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  locateFill: {
    backgroundColor: "rgba(255,255,255,0.78)",
  },
});
