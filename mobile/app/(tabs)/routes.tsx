import { Ionicons } from "@expo/vector-icons";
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
import { colors, gradients, mono } from "@/src/theme";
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
            <Ionicons name="bookmark" size={22} color={colors.accentStrong} />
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
                <Ionicons name="git-branch" size={22} color={colors.accentStrong} />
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
                  <Ionicons name="git-branch" size={18} color={colors.onAccent} />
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
                    <Ionicons name="time-outline" size={12} color={colors.ink2} />
                    <Text style={styles.badgeText}>
                      {formatDuration(r.plan.durationSec ?? 0)}
                    </Text>
                  </View>
                  {r.plan.stops?.length ? (
                    <View style={[styles.badge, styles.badgeTeal]}>
                      <Ionicons name="flash" size={12} color={colors.teal} />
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
                  <Ionicons name="arrow-forward" size={16} color={colors.onAccent} />
                </Pressable>
                <Pressable
                  style={styles.dangerBtn}
                  onPress={() => void remove(r.id)}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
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
    color: colors.accentStrong,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 4,
    marginBottom: 18,
    fontSize: 36,
    fontWeight: "900",
    color: colors.ink,
    letterSpacing: -1,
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
  emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: "800" },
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
  cardTitle: { fontWeight: "800", color: colors.ink, fontSize: 16 },
  cardMeta: { marginTop: 2, color: colors.muted, fontSize: 13 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 12 },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  badgeTeal: { backgroundColor: colors.tealSoft },
  badgeText: { color: colors.ink2, fontSize: 12, fontWeight: "700", fontFamily: mono },
  row: { flexDirection: "row", gap: 8, marginTop: 14 },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    borderRadius: 16,
    backgroundColor: colors.white,
    paddingVertical: 12,
    paddingHorizontal: 22,
    alignItems: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "800" },
  dangerBtn: {
    width: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,93,108,0.25)",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.dangerSoft,
  },
  dangerText: { color: colors.danger, fontWeight: "700" },
});
