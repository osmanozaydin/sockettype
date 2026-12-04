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
import { colors } from "@/src/theme";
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
      <Text style={styles.eyebrow}>Rotalar</Text>
      <Text style={styles.title}>Kayıtlı Rotalarım</Text>

      {!user ? (
        <View style={styles.emptyCard}>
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
            <Text style={styles.emptyText}>
              Henüz kayıtlı rota yok. Haritada rota oluşturup kaydet.
            </Text>
          ) : null}
          {routes.map((r) => (
            <View key={r.id} style={styles.card}>
              <Text style={styles.cardTitle}>{r.title}</Text>
              <Text style={styles.cardMeta}>
                {r.originLabel} → {r.destinationLabel}
              </Text>
              {r.plan?.totalDistanceKm != null ? (
                <Text style={styles.cardMeta}>
                  {r.plan.totalDistanceKm} km ·{" "}
                  {formatDuration(r.plan.durationSec ?? 0)}
                  {r.plan.stops?.length
                    ? ` · ${r.plan.stops.length} durak`
                    : ""}
                </Text>
              ) : null}
              <View style={styles.row}>
                <Pressable
                  style={styles.primaryBtn}
                  onPress={() => openOnMap(r)}
                >
                  <Text style={styles.primaryBtnText}>Haritada göster</Text>
                </Pressable>
                <Pressable
                  style={styles.dangerBtn}
                  onPress={() => void remove(r.id)}
                >
                  <Text style={styles.dangerText}>Sil</Text>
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
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
  },
  emptyCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#fff",
    padding: 16,
  },
  emptyText: { color: colors.muted, marginBottom: 12 },
  error: {
    color: colors.danger,
    backgroundColor: "#FFF1EB",
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
    overflow: "hidden",
    fontWeight: "600",
  },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#fff",
    padding: 14,
    marginBottom: 10,
  },
  cardTitle: { fontWeight: "800", color: colors.ink, fontSize: 16 },
  cardMeta: { marginTop: 4, color: colors.muted, fontSize: 13 },
  row: { flexDirection: "row", gap: 8, marginTop: 12 },
  primaryBtn: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: colors.accent,
    paddingVertical: 12,
    alignItems: "center",
  },
  primaryBtnText: { color: "#fff", fontWeight: "800" },
  dangerBtn: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
  },
  dangerText: { color: colors.danger, fontWeight: "700" },
});
