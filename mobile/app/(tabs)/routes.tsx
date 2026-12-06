import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SavedRouteSummary } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { useRouteBridge } from "@/src/context/RouteBridgeContext";
import { formatDuration } from "@/src/lib/navigation";
import { colors, gradients, eyebrow, hexA } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function RoutesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { openSavedRoute } = useRouteBridge();
  const [routes, setRoutes] = useState<SavedRouteSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setRoutes([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSavedRoutes();
      setRoutes(data.routes ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Rotalar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  function remove(id: string) {
    Alert.alert("Rotayı sil", "Bu kayıtlı rota silinsin mi?", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          void (async () => {
            try {
              await api.deleteSavedRoute(id);
              setRoutes((prev) => prev.filter((r) => r.id !== id));
            } catch (e) {
              setError(e instanceof Error ? e.message : "Silinemedi");
            }
          })();
        },
      },
    ]);
  }

  function openOnMap(route: SavedRouteSummary) {
    if (!route.plan?.coords?.length) {
      setError("Bu kayıtta çizilebilir rota verisi yok.");
      return;
    }
    openSavedRoute(route);
    router.push("/map");
  }

  const padBottom = glassTabClearance(insets, 24);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 12 }]}>
      <Text style={styles.eyebrow}>Kütüphane</Text>
      <Text style={styles.title}>Rotalarım</Text>

      {!user ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Feather name="bookmark" size={22} color={colors.accentStrong} />
          </View>
          <Text style={styles.emptyTitle}>Rotaların burada toplanır</Text>
          <Text style={styles.emptyText}>
            Kayıtlı rotalarını görmek için giriş yap.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push("/auth")}>
            <Text style={styles.primaryBtnText}>Giriş yap</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: padBottom }}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={() => void load()} />
          }
        >
          {error ? <Text style={styles.error}>{error}</Text> : null}
          {loading && routes.length === 0 ? (
            <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
          ) : null}
          {!loading && routes.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Feather name="navigation" size={22} color={colors.accentStrong} />
              </View>
              <Text style={styles.emptyTitle}>Henüz kayıtlı rota yok</Text>
              <Text style={styles.emptyText}>
                Haritada bir rota planla ve “Kaydet”e dokun.
              </Text>
            </View>
          ) : null}
          {routes.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.cardHead}>
                <LinearGradient
                  colors={gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.cardIcon}
                >
                  <Feather name="navigation" size={18} color={colors.onAccent} />
                </LinearGradient>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {r.originLabel} → {r.destinationLabel}
                  </Text>
                </View>
              </View>
              {r.plan?.totalDistanceKm != null ? (
                <View style={styles.badges}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{r.plan.totalDistanceKm} km</Text>
                  </View>
                  <View style={styles.badge}>
                    <Feather name="clock" size={12} color={colors.ink2} />
                    <Text style={styles.badgeText}>
                      {formatDuration(r.plan.durationSec ?? 0)}
                    </Text>
                  </View>
                  {r.plan.stops?.length ? (
                    <View style={[styles.badge, styles.badgeTeal]}>
                      <Feather name="zap" size={12} color={colors.teal} />
                      <Text style={[styles.badgeText, { color: colors.teal }]}>
                        {r.plan.stops.length} durak
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <View style={styles.row}>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => openOnMap(r)}
                >
                  <Text style={styles.primaryBtnText}>Haritada aç</Text>
                  <Feather name="arrow-right" size={16} color={colors.onAccent} />
                </Pressable>
                <Pressable
                  style={styles.shareBtn}
                  onPress={() =>
                    router.navigate({ pathname: "/(tabs)/social/create", params: { shareRoute: r.id } } as never)
                  }
                  accessibilityLabel="ST Sosyal'de paylaş"
                >
                  <Feather name="share-2" size={17} color={colors.social} />
                </Pressable>
                <Pressable
                  style={styles.dangerBtn}
                  onPress={() => void remove(r.id)}
                >
                  <Feather name="trash-2" size={18} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  eyebrow: {
    ...eyebrow,
  },
  title: {
    marginTop: 4,
    marginBottom: 18,
    fontSize: 36,
    fontWeight: "600",
    color: colors.ink,
    letterSpacing: -0.8,
  },
  emptyCard: {
    alignItems: "center",
    borderRadius: 28,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.lineStrong,
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.accentSoft,
    marginBottom: 14,
  },
  emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: "600" },
  emptyText: {
    marginTop: 6,
    marginBottom: 14,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    overflow: "hidden",
    fontWeight: "600",
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 16,
    marginBottom: 10,
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontWeight: "600", color: colors.ink, fontSize: 16 },
  cardMeta: { marginTop: 2, color: colors.muted, fontSize: 13 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.tint,
  },
  badgeTeal: { backgroundColor: colors.tealSoft },
  badgeText: { color: colors.ink2, fontSize: 12, fontWeight: "700", fontVariant: ["tabular-nums"] },
  row: { flexDirection: "row", gap: 8, marginTop: 14 },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "600" },
  dangerBtn: {
    width: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(207,61,54,0.22)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.dangerSoft,
  },
  dangerText: { color: colors.danger, fontWeight: "700" },
  shareBtn: {
    width: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: hexA(colors.social, 0.22),
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: hexA(colors.social, 0.08),
  },
});
