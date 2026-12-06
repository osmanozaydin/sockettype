import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, type LayoutChangeEvent, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { RoutePreview, SavedRouteSummary, SharedRoute } from "@/src/api/types";
import { useRouteBridge } from "@/src/context/RouteBridgeContext";
import { formatRouteDuration, projectPreview, thinCoords } from "@/src/lib/route-preview";
import { colors, radius } from "@/src/theme";

/**
 * Rota çizgisinin hafif önizlemesi: harita karosu ya da SVG paketi olmadan,
 * döndürülmüş ince View parçalarıyla çizilir.
 */
export function RouteSketch({ preview, height = 150 }: { preview: RoutePreview; height?: number }) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const p = width ? projectPreview(preview, width, height, 16) : null;

  return (
    <View style={[s.sketch, { height }]} onLayout={onLayout} accessibilityLabel="Rota önizlemesi">
      {p
        ? p.line.slice(1).map(([x2, y2], i) => {
            const [x1, y1] = p.line[i];
            const len = Math.hypot(x2 - x1, y2 - y1);
            if (len < 0.5) return null;
            const angle = Math.atan2(y2 - y1, x2 - x1);
            return (
              <View
                key={i}
                style={[
                  s.seg,
                  {
                    width: len + 3,
                    left: (x1 + x2) / 2 - (len + 3) / 2,
                    top: (y1 + y2) / 2 - 2,
                    transform: [{ rotate: `${angle}rad` }],
                  },
                ]}
              />
            );
          })
        : null}
      {p?.stops.map(([x, y], i) => (
        <View key={`s${i}`} style={[s.stop, { left: x - 8, top: y - 8 }]}>
          <Feather name="zap" size={8} color="#fff" />
        </View>
      ))}
      {p ? <View style={[s.origin, { left: p.origin[0] - 6, top: p.origin[1] - 6 }]} /> : null}
      {p ? <View style={[s.dest, { left: p.destination[0] - 7, top: p.destination[1] - 7 }]} /> : null}
    </View>
  );
}

/** Gönderideki paylaşılan rota kartı. */
export function SharedRouteCard({ postId, route, mine }: { postId: string; route: SharedRoute; mine: boolean }) {
  const router = useRouter();
  const { openPlan } = useRouteBridge();
  const [opening, setOpening] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [saveCount, setSaveCount] = useState(route.saveCount);
  const [error, setError] = useState<string | null>(null);

  const open = async () => {
    setOpening(true);
    setError(null);
    try {
      const d = await api.getPostRoutePlan(postId);
      openPlan(d.plan, d.title);
      router.navigate("/map" as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rota açılamadı");
    } finally {
      setOpening(false);
    }
  };

  const save = async () => {
    setSaveState("saving");
    setError(null);
    try {
      const d = await api.savePostRoute(postId);
      setSaveCount(d.saveCount);
      setSaveState("saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
      setSaveState("idle");
    }
  };

  return (
    <View style={s.card}>
      <Pressable onPress={() => void open()}>
        <RouteSketch preview={route.preview} />
      </Pressable>
      <View style={s.body}>
        <View style={s.titleRow}>
          <Feather name="git-commit" size={14} color={colors.accent} />
          <Text style={s.title} numberOfLines={1}>
            {route.originLabel} → {route.destinationLabel}
          </Text>
        </View>
        <View style={s.stats}>
          <Stat icon="navigation" text={`${Math.round(route.distanceKm)} km`} />
          <Stat icon="clock" text={formatRouteDuration(route.durationSec)} />
          <Stat icon="zap" text={route.stopCount ? `${route.stopCount} şarj molası` : "Molasız"} />
          {saveCount ? <Stat icon="bookmark" text={`${saveCount} kişi kaydetti`} /> : null}
        </View>
        {route.brands.length ? (
          <Text style={s.brands} numberOfLines={1}>
            {route.brands.join(" · ")}
          </Text>
        ) : null}
        {error ? <Text style={s.error}>{error}</Text> : null}
        <View style={s.actions}>
          <Pressable style={[s.btn, s.btnPrimary]} onPress={() => void open()} disabled={opening}>
            {opening ? (
              <ActivityIndicator size="small" color={colors.onAccent} />
            ) : (
              <Feather name="map" size={14} color={colors.onAccent} />
            )}
            <Text style={[s.btnText, { color: colors.onAccent }]}>Haritada aç</Text>
          </Pressable>
          {!mine ? (
            <Pressable style={s.btn} onPress={() => void save()} disabled={saveState !== "idle"}>
              {saveState === "saving" ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <Feather
                  name={saveState === "saved" ? "check" : "bookmark"}
                  size={14}
                  color={saveState === "saved" ? colors.teal : colors.ink}
                />
              )}
              <Text style={s.btnText}>{saveState === "saved" ? "Rotalarına eklendi" : "Rotalarıma kaydet"}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Stat({ icon, text }: { icon: keyof typeof Feather.glyphMap; text: string }) {
  return (
    <View style={s.stat}>
      <Feather name={icon} size={12} color={colors.ink2} />
      <Text style={s.statText}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  sketch: { width: "100%", overflow: "hidden", backgroundColor: colors.sunken },
  seg: { position: "absolute", height: 4, borderRadius: 2, backgroundColor: colors.accent },
  stop: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.teal,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  origin: {
    position: "absolute",
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.ink,
  },
  dest: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  card: {
    marginTop: 10,
    overflow: "hidden",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  body: { padding: 12, gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  title: { flex: 1, fontSize: 14.5, fontWeight: "600", color: colors.ink },
  stats: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4 },
  stat: { flexDirection: "row", alignItems: "center", gap: 4 },
  statText: { fontSize: 12.5, fontWeight: "500", color: colors.ink2 },
  brands: { fontSize: 12, color: colors.muted },
  error: { fontSize: 12, color: colors.danger },
  actions: { flexDirection: "row", gap: 8, marginTop: 2 },
  btn: {
    flex: 1,
    height: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  btnPrimary: { backgroundColor: colors.accent, borderColor: colors.accent },
  btnText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  pickHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pickTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  pickDone: { fontSize: 15, fontWeight: "600", color: colors.accent },
  pickEmpty: { alignItems: "center", gap: 6, paddingVertical: 30 },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  pickThumb: { width: 96, overflow: "hidden", borderRadius: radius.sm },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
});

/** Kayıtlı rotalardan paylaşılacak olanı seçme. */
export function RoutePicker({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (route: SavedRouteSummary) => void;
}) {
  const router = useRouter();
  const [routes, setRoutes] = useState<SavedRouteSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    api
      .getSavedRoutes()
      .then((d) => setRoutes(d.routes))
      .catch((e) => setError(e instanceof Error ? e.message : "Rotalar yüklenemedi"));
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose} onShow={load}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={s.pickHead}>
          <View style={{ width: 60 }} />
          <Text style={s.pickTitle}>Rota paylaş</Text>
          <Pressable onPress={onClose} hitSlop={8} style={{ width: 60, alignItems: "flex-end" }}>
            <Text style={s.pickDone}>Kapat</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {!routes && !error ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.muted} /> : null}
          {routes && !routes.length ? (
            <View style={s.pickEmpty}>
              <Feather name="navigation" size={20} color={colors.accent} />
              <Text style={s.title}>Henüz kayıtlı rotan yok</Text>
              <Text style={s.brands}>Haritada bir rota planla ve kaydet, sonra burada paylaş.</Text>
              <Pressable
                style={[s.btn, s.btnPrimary, { flex: 0, paddingHorizontal: 16, marginTop: 6 }]}
                onPress={() => {
                  onClose();
                  router.navigate("/map" as never);
                }}
              >
                <Text style={[s.btnText, { color: colors.onAccent }]}>Rota planla</Text>
              </Pressable>
            </View>
          ) : null}
          {routes?.map((r) => (
            <Pressable
              key={r.id}
              style={({ pressed }) => [s.pickRow, pressed && { opacity: 0.7 }]}
              onPress={() => {
                onPick(r);
                onClose();
              }}
            >
              {r.plan?.coords?.length ? (
                <View style={s.pickThumb}>
                  <RouteSketch height={64} preview={savedPreview(r)} />
                </View>
              ) : null}
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.title} numberOfLines={2}>
                  {r.originLabel} → {r.destinationLabel}
                </Text>
                <Text style={s.brands}>{routeMeta(r)}</Text>
              </View>
              <Feather name="plus-circle" size={18} color={colors.accent} />
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function savedPreview(r: SavedRouteSummary): RoutePreview {
  return {
    // plan.coords [lng, lat]; önizleme [lat, lng] bekler
    line: thinCoords(r.plan?.coords ?? []).map(([lng, lat]) => [lat, lng] as [number, number]),
    stops: (r.plan?.stops ?? []).map((st) => ({ lat: st.lat, lng: st.lng, title: st.title, brand: st.brand })),
    origin: { lat: r.originLat, lng: r.originLng },
    destination: { lat: r.destinationLat, lng: r.destinationLng },
  };
}

export function routeMeta(r: SavedRouteSummary) {
  const stops = r.plan?.stops?.length ?? 0;
  return `${Math.round(r.plan?.totalDistanceKm ?? 0)} km · ${formatRouteDuration(r.plan?.durationSec ?? 0)} · ${
    stops ? `${stops} mola` : "molasız"
  }`;
}

/** Oluşturucuda seçili rota. */
export function RouteChip({ route, onRemove }: { route: SavedRouteSummary; onRemove: () => void }) {
  return (
    <View style={s.chip}>
      <Feather name="navigation" size={15} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {route.originLabel} → {route.destinationLabel}
        </Text>
        <Text style={s.brands}>{routeMeta(route)}</Text>
      </View>
      <Pressable onPress={onRemove} hitSlop={8} accessibilityLabel="Rotayı kaldır">
        <Feather name="x" size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}
