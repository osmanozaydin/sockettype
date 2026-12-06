import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { api } from "@/src/api/client";
import type {
  BrandItem,
  GeoPlace,
  RoutePlan,
  RoutePreset,
  RouteStrategy,
  RouteViaItem,
  SocketFilter,
  StationDetail,
  UserVehicle,
} from "@/src/api/types";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import {
  estimateEtaSeconds,
  formatDuration,
  type NavFrame,
} from "@/src/lib/navigation";
import { buildRouteLegs, formatPriceRange } from "@/src/lib/route-legs";
import { shareStationOrRoute } from "@/src/lib/share";
import { colors, eyebrow } from "@/src/theme";
import { EditableStops, RoutePrefs } from "@/src/components/route/RouteEditor";
import { glassTabClearance } from "@/src/theme/layout";

type Step = "form" | "soc" | "result";
type PlaceField = "origin" | "destination";

type Props = {
  open: boolean;
  userLoggedIn: boolean;
  vehicles: UserVehicle[];
  plan: RoutePlan | null;
  driving: boolean;
  collapsed?: boolean;
  showCollapsedPeek?: boolean;
  navFrame: NavFrame | null;
  gpsError?: string | null;
  presetDestination?: RoutePreset | null;
  focusedStopId?: number | null;
  /** Kayıtlı rota / dışarıdan plan yüklendiğinde artan anahtar */
  planImportKey?: number | null;
  onRequireAuth: () => void;
  onOpenVehicles: () => void;
  onToggleCollapsed?: () => void;
  onPlanReady: (plan: RoutePlan) => void;
  onClearPlan: () => void;
  onStartDriving: () => void;
  onStopDriving: () => void;
  onFocusStop?: (stationId: number) => void;
  onClose: () => void;
  defaultEndSoc?: number;
  defaultChargeTargetSoc?: number;
  defaultStrategy?: RouteStrategy;
  defaultSocketFilter?: SocketFilter;
  favoriteBrands?: BrandItem[];
  onSaveRoute?: (plan: RoutePlan) => Promise<void> | void;
};

function SocStepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.socRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.muted}>{label}</Text>
        <Text style={styles.socValue}>%{value}</Text>
      </View>
      <View style={styles.stepper}>
        <Pressable
          style={styles.stepBtn}
          onPress={() => onChange(Math.max(min, value - 5))}
        >
          <Text style={styles.stepBtnText}>−</Text>
        </Pressable>
        <Pressable
          style={styles.stepBtn}
          onPress={() => onChange(Math.min(max, value + 5))}
        >
          <Text style={styles.stepBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function RouteSheet({
  open,
  userLoggedIn,
  vehicles,
  plan,
  driving,
  collapsed = false,
  showCollapsedPeek = true,
  navFrame,
  gpsError = null,
  presetDestination = null,
  focusedStopId = null,
  planImportKey = null,
  onRequireAuth,
  onOpenVehicles,
  onToggleCollapsed,
  onPlanReady,
  onClearPlan,
  onStartDriving,
  onStopDriving,
  onFocusStop,
  onClose,
  defaultEndSoc = 20,
  defaultChargeTargetSoc = 80,
  defaultStrategy = "auto",
  defaultSocketFilter = "any",
  favoriteBrands = [],
  onSaveRoute,
}: Props) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const [step, setStep] = useState<Step>("form");
  const [vehicleId, setVehicleId] = useState("");
  const [originQuery, setOriginQuery] = useState("");
  const [originResults, setOriginResults] = useState<GeoPlace[]>([]);
  const [destQuery, setDestQuery] = useState("");
  const [destResults, setDestResults] = useState<GeoPlace[]>([]);
  const [destination, setDestination] = useState<GeoPlace | null>(null);
  const [origin, setOrigin] = useState<GeoPlace | null>(null);
  const [locatingField, setLocatingField] = useState<PlaceField | null>(null);
  const [startSoc, setStartSoc] = useState(80);
  const [endSoc, setEndSoc] = useState(defaultEndSoc);
  const [chargeTargetSoc, setChargeTargetSoc] = useState(defaultChargeTargetSoc);
  const [strategy, setStrategy] = useState<RouteStrategy>(defaultStrategy);
  const [socketFilter, setSocketFilter] = useState<SocketFilter>(defaultSocketFilter);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brandFallbackPrompt, setBrandFallbackPrompt] = useState<string | null>(
    null,
  );
  const [shareHint, setShareHint] = useState<string | null>(null);
  const [driveDetailOpen, setDriveDetailOpen] = useState(false);
  const [expandedStopId, setExpandedStopId] = useState<number | null>(null);
  const [stopDetails, setStopDetails] = useState<
    Record<number, StationDetail | "loading" | "error">
  >({});
  const lastPresetKey = useRef<number | null>(null);
  const lastImportKey = useRef<number | null>(null);
  const advanceToSocWhenReady = useRef(false);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId) ?? null;
  const tabClear = glassTabClearance(insets, 12);
  const bottomPad = 12;
  const bottomOffset =
    keyboardHeight > 0
      ? Math.max(keyboardHeight - insets.bottom + 8, 12)
      : tabClear;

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
    setStrategy(defaultStrategy);
    setSocketFilter(defaultSocketFilter);
  }, [open, defaultEndSoc, defaultChargeTargetSoc, defaultStrategy, defaultSocketFilter]);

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
    void useCurrentLocation("origin");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, presetDestination]);

  useEffect(() => {
    if (!open || planImportKey == null || !plan?.ok) return;
    if (lastImportKey.current === planImportKey) return;
    lastImportKey.current = planImportKey;
    setOrigin(plan.origin);
    setOriginQuery(plan.origin.label);
    setOriginResults([]);
    setDestination(plan.destination);
    setDestQuery(plan.destination.label);
    setDestResults([]);
    setStartSoc(plan.startSoc ?? 80);
    setEndSoc(plan.endSoc ?? defaultEndSoc);
    setChargeTargetSoc(plan.chargeTargetSoc ?? defaultChargeTargetSoc);
    setDriveDetailOpen(true);
    setExpandedStopId(null);
    setError(null);
    setShareHint(null);
    setStep("result");
  }, [
    open,
    planImportKey,
    plan,
    defaultEndSoc,
    defaultChargeTargetSoc,
  ]);

  useEffect(() => {
    if (!open || !advanceToSocWhenReady.current) return;
    if (!userLoggedIn || !vehicles.length || !origin || !destination) return;
    advanceToSocWhenReady.current = false;
    setStep("soc");
  }, [open, userLoggedIn, vehicles.length, origin, destination]);

  useEffect(() => {
    if (!driving) {
      setDriveDetailOpen(false);
      setExpandedStopId(null);
    }
  }, [driving]);

  // Plan varken form adımında kalma (tab dönüşü / remount)
  useEffect(() => {
    if (!open || driving) return;
    if (plan?.ok && step === "form") {
      setStep("result");
    }
  }, [open, plan?.ok, driving, step]);

  useEffect(() => {
    function schedule(
      query: string,
      selected: GeoPlace | null,
      setResults: (v: GeoPlace[]) => void,
    ) {
      if (!query.trim() || selected?.label === query) {
        setResults([]);
        return () => {};
      }
      const handle = setTimeout(() => {
        void (async () => {
          try {
            const data = await api.geocode(query.trim());
            setResults(data.results ?? []);
          } catch {
            setResults([]);
          }
        })();
      }, 350);
      return () => clearTimeout(handle);
    }
    const clearOrigin = schedule(originQuery, origin, setOriginResults);
    const clearDest = schedule(destQuery, destination, setDestResults);
    return () => {
      clearOrigin();
      clearDest();
    };
  }, [originQuery, origin, destQuery, destination]);

  async function useCurrentLocation(field: PlaceField) {
    setLocatingField(field);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Konum izni reddedildi. Mevcut konum için GPS izni gerekli.");
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });
      const place: GeoPlace = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        label: "Mevcut konum",
      };
      if (field === "origin") {
        setOrigin(place);
        setOriginQuery(place.label);
        setOriginResults([]);
      } else {
        setDestination(place);
        setDestQuery(place.label);
        setDestResults([]);
      }
    } catch {
      setError("GPS konumu alınamıyor.");
    } finally {
      setLocatingField(null);
    }
  }

  async function ensureStopDetail(stationId: number) {
    if (stopDetails[stationId] && stopDetails[stationId] !== "error") return;
    setStopDetails((prev) => ({ ...prev, [stationId]: "loading" }));
    try {
      const detail = await api.getStation(stationId);
      setStopDetails((prev) => ({ ...prev, [stationId]: detail }));
    } catch {
      setStopDetails((prev) => ({ ...prev, [stationId]: "error" }));
    }
  }

  const routeLegs = useMemo(
    () => (plan?.ok ? buildRouteLegs(plan) : []),
    [plan],
  );

  function goToSocStep() {
    Keyboard.dismiss();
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
      const data = await api.planRoute({
        origin,
        destination,
        wltpKm: selectedVehicle.wltpKm,
        startSoc,
        endSoc,
        chargeTargetSoc,
        preferredBrands:
          preferredBrands.length > 0 ? preferredBrands : undefined,
        allowOtherBrands,
        strategy,
        socketFilter,
        catalogId: selectedVehicle.catalogId || undefined,
      });
      if (data.code === "NEEDS_OTHER_BRANDS") {
        setBrandFallbackPrompt(
          data.error ??
            "Favori firmaların istasyonlarıyla bu rota kurulamadı. Diğer firmalarla rota oluşturayım mı?",
        );
        setStep("soc");
        return;
      }
      onPlanReady(data);
      setStep("result");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rota servisine ulaşılamadı");
    } finally {
      setBusy(false);
    }
  }

  /** Sonuç ekranındaki durak düzenlemelerini uygular. */
  async function replan(via: RouteViaItem[], fill: boolean) {
    if (!plan) return;
    setEditing(true);
    setError(null);
    const preferredBrands = favoriteBrands.map((b) => b.name);
    const send = (allowOtherBrands: boolean) =>
      api.planRoute({
        origin: plan.origin,
        destination: plan.destination,
        wltpKm: selectedVehicle?.wltpKm ?? plan.effectiveWltpKm,
        catalogId: selectedVehicle?.catalogId || undefined,
        startSoc: plan.startSoc,
        endSoc: plan.endSoc,
        chargeTargetSoc: plan.chargeTargetSoc,
        strategy: plan.strategy ?? strategy,
        socketFilter: plan.socketFilter ?? socketFilter,
        preferredBrands: preferredBrands.length ? preferredBrands : undefined,
        allowOtherBrands,
        via,
        fill,
      });
    try {
      let data = await send(plan.brandMode !== "preferred");
      if (data.code === "NEEDS_OTHER_BRANDS") data = await send(true);
      if (!data.ok) {
        setError(data.error ?? "Rota güncellenemedi");
        return;
      }
      onPlanReady(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rota güncellenemedi");
    } finally {
      setEditing(false);
    }
  }

  if (!open) return null;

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

  if (collapsed && showCollapsedPeek) {
    return (
      <View
        style={[styles.peek, { bottom: bottomOffset, paddingBottom: bottomPad }]}
      >
        <Pressable onPress={onToggleCollapsed}>
          <View style={styles.handleLight} />
          <View style={styles.peekRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.peekBrand}>{peekEyebrow}</Text>
              <Text style={styles.peekTitle} numberOfLines={1}>
                {peekTitle}
                <Text style={styles.peekMeta}> {peekMeta}</Text>
              </Text>
            </View>
            <View style={styles.peekOpen}>
              <Text style={styles.peekOpenText}>Detay</Text>
            </View>
          </View>
        </Pressable>
        {plan || driving ? (
          <View style={styles.peekActions}>
            {driving ? (
              <Pressable
                style={styles.peekActionBtn}
                onPress={onStopDriving}
              >
                <Text style={styles.peekActionText}>Sürüşü bitir</Text>
              </Pressable>
            ) : null}
            {plan ? (
              <Pressable
                style={[styles.peekActionBtn, styles.peekActionDanger]}
                onPress={() => {
                  onStopDriving();
                  onClearPlan();
                  setStep("form");
                }}
              >
                <Text style={styles.peekActionDangerText}>Rotayı kapat</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }

  // İstasyon detayı öndeyken bile sürüş/rota için mini çıkış çubuğu
  if (collapsed && (driving || plan)) {
    return (
      <View
        style={[
          styles.peekMini,
          { bottom: bottomOffset, paddingBottom: bottomPad },
        ]}
      >
        <Pressable
          style={styles.peekMiniBtn}
          onPress={() => {
            onToggleCollapsed?.();
          }}
        >
          <Text style={styles.peekOpenText}>
            {driving ? "Sürüş detayı" : "Rota detayı"}
          </Text>
        </Pressable>
        {driving ? (
          <Pressable style={styles.peekMiniBtn} onPress={onStopDriving}>
            <Text style={styles.peekActionText}>Bitir</Text>
          </Pressable>
        ) : (
          <Pressable
            style={styles.peekMiniBtn}
            onPress={() => {
              onStopDriving();
              onClearPlan();
              setStep("form");
            }}
          >
            <Text style={styles.peekActionDangerText}>Kapat</Text>
          </Pressable>
        )}
      </View>
    );
  }

  if (collapsed) return null;

  return (
    <View
      style={[
        styles.sheet,
        {
          bottom: bottomOffset,
          paddingBottom: bottomPad,
          maxHeight:
            keyboardHeight > 0
              ? "48%"
              : driving && driveDetailOpen
                ? "72%"
                : "58%",
        },
      ]}
    >
      <Pressable onPress={onToggleCollapsed} hitSlop={8}>
        <View style={styles.handle} />
        <Text style={styles.collapseHint}>Haritayı görmek için dokun</Text>
      </Pressable>

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>Rota</Text>
          <Text style={styles.title}>
            {driving ? "Sürüş modu" : "Nereye?"}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {plan ? (
            <Pressable
              onPress={() => {
                onStopDriving();
                onClearPlan();
                setStep("form");
              }}
            >
              <Text style={styles.linkMuted}>Temizle</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {step === "form" && !driving ? (
          <View style={styles.block}>
            <Text style={styles.label}>Araç</Text>
            {vehicles.length === 0 ? (
              <Pressable style={styles.dashedBtn} onPress={onOpenVehicles}>
                <Text style={styles.dashedBtnText}>Araç ekle…</Text>
              </Pressable>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {vehicles.map((v) => (
                    <Pressable
                      key={v.id}
                      onPress={() => setVehicleId(v.id)}
                      style={[
                        styles.chip,
                        vehicleId === v.id && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          vehicleId === v.id && styles.chipTextActive,
                        ]}
                      >
                        {(v.nickname ? `${v.nickname} · ` : "") +
                          `${v.brand} ${v.model}`}
                      </Text>
                    </Pressable>
                  ))}
                  <Pressable style={styles.chip} onPress={onOpenVehicles}>
                    <Text style={styles.chipText}>+ Araç</Text>
                  </Pressable>
                </View>
              </ScrollView>
            )}

            <Text style={[styles.label, { marginTop: 12 }]}>Başlangıç</Text>
            <TextInput
              value={originQuery}
              onChangeText={(t) => {
                setOriginQuery(t);
                setOrigin(null);
              }}
              placeholder="Şehir, ilçe, adres…"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="search"
            />
            <Pressable
              style={styles.locChip}
              onPress={() => void useCurrentLocation("origin")}
            >
              <Text style={styles.locChipText}>
                {locatingField === "origin"
                  ? "Konum alınıyor…"
                  : "Mevcut konum"}
              </Text>
            </Pressable>
            {originResults.length > 0 && !origin ? (
              <View style={styles.results}>
                {originResults.map((r) => (
                  <Pressable
                    key={`o-${r.lat}-${r.lng}-${r.label}`}
                    style={styles.resultRow}
                    onPress={() => {
                      Keyboard.dismiss();
                      setOrigin(r);
                      setOriginQuery(r.label);
                      setOriginResults([]);
                    }}
                  >
                    <Text style={styles.resultText}>{r.label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <Text style={[styles.label, { marginTop: 12 }]}>Nereye?</Text>
            <TextInput
              value={destQuery}
              onChangeText={(t) => {
                setDestQuery(t);
                setDestination(null);
              }}
              placeholder="Şehir, ilçe, adres…"
              placeholderTextColor={colors.muted}
              style={styles.input}
              returnKeyType="search"
            />
            <Pressable
              style={styles.locChip}
              onPress={() => void useCurrentLocation("destination")}
            >
              <Text style={styles.locChipText}>
                {locatingField === "destination"
                  ? "Konum alınıyor…"
                  : "Mevcut konum"}
              </Text>
            </Pressable>

            {destResults.length > 0 && !destination ? (
              <View style={styles.results}>
                {destResults.map((r) => (
                  <Pressable
                    key={`d-${r.lat}-${r.lng}-${r.label}`}
                    style={styles.resultRow}
                    onPress={() => {
                      Keyboard.dismiss();
                      setDestination(r);
                      setDestQuery(r.label);
                      setDestResults([]);
                    }}
                  >
                    <Text style={styles.resultText}>{r.label}</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable style={styles.primaryBtn} onPress={goToSocStep}>
              <Text style={styles.primaryBtnText}>Git</Text>
            </Pressable>
          </View>
        ) : null}

        {step === "soc" && selectedVehicle && !driving ? (
          <View style={styles.block}>
            <Text style={styles.muted}>
              {selectedVehicle.brand} {selectedVehicle.model} · WLTP{" "}
              <Text style={{ color: colors.ink, fontWeight: "800" }}>
                {selectedVehicle.wltpKm} km
              </Text>
            </Text>

            <SocStepper
              label="Başlangıç şarjı"
              value={startSoc}
              min={10}
              max={100}
              onChange={setStartSoc}
            />
            <SocStepper
              label="Varışta hedef şarj"
              value={endSoc}
              min={5}
              max={80}
              onChange={setEndSoc}
            />
            <SocStepper
              label="Ara şarjlarda hedef"
              value={chargeTargetSoc}
              min={50}
              max={100}
              onChange={setChargeTargetSoc}
            />

            <RoutePrefs
              strategy={strategy}
              socketFilter={socketFilter}
              onStrategy={setStrategy}
              onSocketFilter={setSocketFilter}
            />

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {brandFallbackPrompt ? (
              <View style={styles.fallbackCard}>
                <Text style={styles.fallbackText}>{brandFallbackPrompt}</Text>
                <View style={styles.row}>
                  <Pressable
                    style={styles.secondaryBtn}
                    disabled={busy}
                    onPress={() => setBrandFallbackPrompt(null)}
                  >
                    <Text style={styles.secondaryBtnText}>Hayır</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.primaryBtn,
                      { flex: 1 },
                      busy && { opacity: 0.6 },
                    ]}
                    disabled={busy}
                    onPress={() => void calculateRoute(true)}
                  >
                    {busy ? (
                      <ActivityIndicator color={colors.onAccent} />
                    ) : (
                      <Text style={styles.primaryBtnText}>
                        Evet, diğer firmalarla
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : null}

            {favoriteBrands.length > 0 && !brandFallbackPrompt ? (
              <Text style={styles.muted}>
                Öncelik: {favoriteBrands.map((b) => b.name).join(", ")}
              </Text>
            ) : null}

            <View style={styles.row}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  setBrandFallbackPrompt(null);
                  setStep("form");
                }}
              >
                <Text style={styles.secondaryBtnText}>Geri</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, { flex: 1 }, busy && { opacity: 0.6 }]}
                disabled={busy || Boolean(brandFallbackPrompt)}
                onPress={() => void calculateRoute(false)}
              >
                {busy ? (
                  <ActivityIndicator color={colors.onAccent} />
                ) : (
                  <Text style={styles.primaryBtnText}>Rota Oluştur</Text>
                )}
              </Pressable>
            </View>
          </View>
        ) : null}

        {step === "result" && plan && !driving ? (
          <View style={styles.block}>
            {!plan.ok && plan.error ? (
              <Text style={styles.error}>{plan.error}</Text>
            ) : null}

            {plan.brandMode || plan.llmNotes ? (
              <Text style={styles.muted}>
                {plan.brandMode === "preferred"
                  ? "Favori firmalarla planlandı"
                  : plan.brandMode === "all" &&
                      (plan.preferredBrands?.length ?? 0) > 0
                    ? "Tüm firmalarla planlandı"
                    : ""}
                {plan.usedBrands?.length
                  ? ` · ${plan.usedBrands.join(", ")}`
                  : ""}
                {plan.llmNotes ? ` · ${plan.llmNotes}` : ""}
              </Text>
            ) : null}

            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={styles.muted}>Mesafe</Text>
                <Text style={styles.statValue}>{plan.totalDistanceKm} km</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.muted}>Süre</Text>
                <Text style={styles.statValue}>
                  {formatDuration(plan.durationSec)}
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.muted}>Menzil</Text>
                <Text style={styles.statValue}>
                  {Math.round(plan.effectiveWltpKm)} km
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.muted}>Varış SoC</Text>
                <Text style={styles.statValue}>%{plan.estimatedArrivalSoc}</Text>
              </View>
            </View>

            <Text style={[styles.label, { marginTop: 4 }]}>Duraklar</Text>
            <EditableStops
              plan={plan}
              busy={editing}
              focusedStopId={focusedStopId}
              onFocusStop={onFocusStop}
              onApply={(via, fill) => void replan(via, fill)}
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {shareHint ? <Text style={styles.hint}>{shareHint}</Text> : null}

            <View style={styles.rowWrap}>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setStep("soc")}
              >
                <Text style={styles.secondaryBtnText}>Düzenle</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => {
                  void (async () => {
                    setShareHint(null);
                    const ok = await shareStationOrRoute({
                      lat: plan.destination.lat,
                      lng: plan.destination.lng,
                      label: plan.destination.label,
                      originLabel: plan.origin.label,
                    });
                    setShareHint(
                      ok
                        ? "Paylaşım listesinden Tesla’yı seçin."
                        : "Harita açıldı.",
                    );
                  })();
                }}
              >
                <Text style={styles.secondaryBtnText}>Rotayı paylaş</Text>
              </Pressable>
              {onSaveRoute && plan.ok ? (
                <Pressable
                  style={[styles.secondaryBtn, saving && { opacity: 0.6 }]}
                  disabled={saving}
                  onPress={() => {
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
                >
                  <Text style={styles.secondaryBtnText}>
                    {saving ? "Kaydediliyor…" : "Rotayı kaydet"}
                  </Text>
                </Pressable>
              ) : null}
              {plan.ok ? (
                <Pressable
                  style={[styles.primaryBtn, { flexGrow: 1, minWidth: 120 }]}
                  onPress={onStartDriving}
                >
                  <Text style={styles.primaryBtnText}>Sürüş</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {driving && plan ? (
          <View style={styles.block}>
            {gpsError ? <Text style={styles.error}>{gpsError}</Text> : null}
            {!gpsError && !navFrame ? (
              <Text style={styles.waiting}>GPS sinyali bekleniyor…</Text>
            ) : null}

            <View style={styles.driveCard}>
              <Text style={styles.driveLabel}>Kalan</Text>
              <Text style={styles.driveKm}>
                {navFrame ? `${navFrame.remainingKm.toFixed(1)} km` : "—"}
              </Text>
              <Text style={styles.driveMeta}>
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
              </Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.min(100, (navFrame?.progressRatio ?? 0) * 100)}%`,
                    },
                  ]}
                />
              </View>
            </View>

            {navFrame?.offRoute ? (
              <Text style={styles.warn}>
                Rota dışındasınız (~{Math.round(navFrame.offRouteMeters)} m).
              </Text>
            ) : null}

            <View style={styles.nextCard}>
              <Text style={styles.muted}>Sıradaki</Text>
              {navFrame?.nextStop ? (
                <>
                  <Text style={styles.stopTitle}>
                    {navFrame.nextStop.order}. {navFrame.nextStop.title}
                  </Text>
                  <Text style={styles.muted}>
                    {navFrame.distanceToNextStopKm?.toFixed(1)} km · varış %
                    {navFrame.nextStop.arriveSoc}
                  </Text>
                </>
              ) : (
                <Text style={styles.stopTitle}>
                  Varış · {plan.destination.label}
                </Text>
              )}
            </View>

            <Pressable
              style={styles.detailToggle}
              onPress={() => setDriveDetailOpen((v) => !v)}
            >
              <Text style={styles.detailToggleText}>
                {driveDetailOpen ? "Detayı gizle" : "Rota detayı"}
              </Text>
              <Text style={styles.detailToggleChevron}>
                {driveDetailOpen ? "▾" : "▸"}
              </Text>
            </Pressable>

            {driveDetailOpen ? (
              <View style={styles.detailPanel}>
                <Text style={styles.label}>Duraklar ve aralıklar</Text>
                {routeLegs.map((leg, idx) => {
                  const stop =
                    leg.to.kind === "stop" ? leg.to.stop : null;
                  const expanded =
                    stop != null && expandedStopId === stop.stationId;
                  const detail =
                    stop != null ? stopDetails[stop.stationId] : null;
                  const priceText =
                    detail && typeof detail === "object"
                      ? formatPriceRange(detail.sockets.map((s) => s.price))
                      : null;
                  const maxKw =
                    detail && typeof detail === "object"
                      ? Math.max(0, ...detail.sockets.map((s) => s.power || 0))
                      : 0;
                  return (
                    <View
                      key={`drive-leg-${idx}`}
                      style={styles.legCard}
                    >
                      <Pressable
                        onPress={() => {
                          if (!stop) return;
                          const next =
                            expandedStopId === stop.stationId
                              ? null
                              : stop.stationId;
                          setExpandedStopId(next);
                          if (next != null) {
                            void ensureStopDetail(next);
                            onFocusStop?.(next);
                          }
                        }}
                        disabled={!stop}
                      >
                        <View style={styles.legTop}>
                          <Text style={styles.legKm}>{leg.distanceKm} km</Text>
                          <Text style={styles.legArrow}>→</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.stopTitle} numberOfLines={2}>
                              {leg.to.label}
                            </Text>
                            <Text style={styles.muted} numberOfLines={1}>
                              {leg.from.label}
                              {stop
                                ? ` · ${stop.brand} · %${stop.arriveSoc}→%${stop.departSoc}`
                                : ""}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                      {expanded && stop ? (
                        <View style={styles.legDetail}>
                          {detail === "loading" ? (
                            <ActivityIndicator color={colors.accent} />
                          ) : detail === "error" || !detail ? (
                            <Text style={styles.muted}>
                              İstasyon detayı alınamadı
                            </Text>
                          ) : (
                            <>
                              {detail.address ? (
                                <Text style={styles.muted}>{detail.address}</Text>
                              ) : null}
                              <Text style={styles.legDetailLine}>
                                {priceText
                                  ? `Fiyat ${priceText}/kWh`
                                  : "Fiyat bilgisi yok"}
                                {maxKw > 0 ? ` · max ${maxKw} kW` : ""}
                              </Text>
                              {detail.sockets.slice(0, 4).map((s) => (
                                <Text
                                  key={s.id}
                                  style={styles.socketLine}
                                >
                                  {s.type}
                                  {s.subType ? ` ${s.subType}` : ""} ·{" "}
                                  {s.power || "—"} kW ·{" "}
                                  {s.price > 0
                                    ? `${s.price.toFixed(2)} ₺`
                                    : "—"}
                                </Text>
                              ))}
                              <Pressable
                                style={styles.miniLink}
                                onPress={() => onFocusStop?.(stop.stationId)}
                              >
                                <Text style={styles.miniLinkText}>
                                  Haritada / tam detay
                                </Text>
                              </Pressable>
                            </>
                          )}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}

            {navFrame?.accuracyM != null ? (
              <Text style={styles.muted}>
                GPS doğruluğu: ±{Math.round(navFrame.accuracyM)} m
              </Text>
            ) : null}

            <Pressable
              style={[styles.secondaryBtn, { marginTop: 10 }]}
              onPress={onStopDriving}
            >
              <Text style={styles.secondaryBtnText}>Sürüşü bitir</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40,
    borderRadius: 28,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    paddingHorizontal: 16,
    paddingTop: 10,
    shadowColor: "#14161A",
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  peek: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40,
    borderRadius: 26,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  handleLight: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(20,22,26,0.18)",
    marginBottom: 10,
  },
  collapseHint: {
    textAlign: "center",
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 8,
  },
  peekRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  peekBrand: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "500",
  },
  peekTitle: { color: colors.ink, fontSize: 17, fontWeight: "600", marginTop: 2 },
  peekMeta: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  peekOpen: {
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  peekOpenText: { color: colors.onAccent, fontWeight: "600", fontSize: 12 },
  peekActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  peekActionBtn: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: colors.tint,
    paddingVertical: 10,
    alignItems: "center",
  },
  peekActionText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  peekActionDanger: {
    backgroundColor: colors.dangerSoft,
  },
  peekActionDangerText: { color: colors.danger, fontWeight: "600", fontSize: 13 },
  peekMini: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40,
    flexDirection: "row",
    gap: 8,
  },
  peekMiniBtn: {
    flex: 1,
    borderRadius: 26,
    backgroundColor: colors.glassStrong,
    paddingVertical: 12,
    alignItems: "center",
  },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 10 },
  eyebrow: {
    ...eyebrow,
  },
  title: {
    marginTop: 2,
    letterSpacing: -0.8,
    fontSize: 22,
    fontWeight: "600",
    color: colors.ink,
  },
  linkMuted: { color: colors.muted, fontWeight: "600" },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  closeText: { color: colors.muted, fontWeight: "700" },
  block: { paddingBottom: 8, gap: 8 },
  label: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  muted: { color: colors.muted, fontSize: 13 },
  chipRow: { flexDirection: "row", gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.bg,
  },
  chipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  chipText: { fontWeight: "700", color: colors.ink, fontSize: 13 },
  chipTextActive: { color: colors.accentStrong },
  dashedBtn: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.line,
    padding: 14,
    backgroundColor: colors.bg,
  },
  dashedBtnText: { fontWeight: "700", color: colors.ink },
  fieldBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.bg,
  },
  fieldBtnText: { fontWeight: "700", color: colors.ink },
  locChip: {
    alignSelf: "flex-start",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  locChipText: {
    color: colors.accentStrong,
    fontWeight: "700",
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
  },
  results: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
    backgroundColor: colors.elevated,
  },
  resultRow: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  resultText: { color: colors.ink, fontSize: 13 },
  error: {
    color: colors.danger,
    fontWeight: "600",
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  fallbackCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.accentSoft,
    padding: 12,
    gap: 10,
  },
  fallbackText: {
    color: colors.ink,
    fontWeight: "600",
    fontSize: 13,
    lineHeight: 18,
  },
  warn: {
    color: colors.warn,
    fontWeight: "600",
    backgroundColor: colors.warnSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  hint: {
    color: colors.accentStrong,
    fontWeight: "600",
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
    fontSize: 12,
  },
  primaryBtn: {
    marginTop: 4,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "600" },
  secondaryBtn: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.elevated,
    alignItems: "center",
  },
  secondaryBtnText: { color: colors.ink, fontWeight: "700" },
  row: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 4 },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  socRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 16,
    backgroundColor: colors.bg,
    padding: 12,
    marginTop: 6,
  },
  socValue: { letterSpacing: -0.8,
    fontSize: 22, fontWeight: "600", color: colors.ink, marginTop: 2 },
  stepper: { flexDirection: "row", gap: 8 },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnText: { fontSize: 20, fontWeight: "700", color: colors.ink },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: {
    width: "48%",
    flexGrow: 1,
    borderRadius: 14,
    backgroundColor: colors.bg,
    padding: 10,
  },
  statValue: { marginTop: 2, fontWeight: "600", color: colors.ink, fontSize: 16 },
  dashedEmpty: {
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.line,
    padding: 12,
    color: colors.muted,
  },
  stopRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    backgroundColor: colors.elevated,
    marginBottom: 6,
  },
  stopRowFocused: {
    borderColor: colors.warn,
    backgroundColor: colors.warnSoft,
  },
  stopBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.warn,
    alignItems: "center",
    justifyContent: "center",
  },
  stopBadgeText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  stopTitle: { fontWeight: "600", color: colors.ink },
  driveCard: {
    borderRadius: 18,
    backgroundColor: colors.ink,
    padding: 16,
  },
  driveLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    fontWeight: "500",
  },
  driveKm: {
    color: "#fff",
    letterSpacing: -0.8,
    fontSize: 34,
    fontWeight: "600",
    marginTop: 4,
  },
  driveMeta: { color: "rgba(255,255,255,0.8)", marginTop: 4 },
  progressTrack: {
    marginTop: 12,
    height: 8,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.accent,
  },
  nextCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    backgroundColor: colors.elevated,
  },
  waiting: {
    color: colors.muted,
    backgroundColor: colors.bg,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  detailToggle: {
    marginTop: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.bg,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  detailToggleText: { fontWeight: "600", color: colors.ink },
  detailToggleChevron: { color: colors.muted, fontWeight: "700", fontSize: 16 },
  detailPanel: { gap: 8, marginTop: 2 },
  legCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.elevated,
    overflow: "hidden",
  },
  legTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    padding: 12,
  },
  legKm: {
    minWidth: 52,
    fontWeight: "600",
    color: colors.accentStrong,
    fontSize: 13,
  },
  legArrow: { color: colors.muted, fontWeight: "700", marginTop: 1 },
  legDetail: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4,
    backgroundColor: colors.bg,
  },
  legDetailLine: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  socketLine: { color: colors.muted, fontSize: 12 },
  miniLink: { marginTop: 6, alignSelf: "flex-start" },
  miniLinkText: { color: colors.accentStrong, fontWeight: "700", fontSize: 13 },
  badgeBlue: { backgroundColor: colors.accent },
  badgeRed: { backgroundColor: colors.danger },
});
