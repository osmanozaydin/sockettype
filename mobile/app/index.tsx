import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { Region } from "react-native-maps";
import { api } from "@/src/api/client";
import type { StationDetail, StationSummary } from "@/src/api/types";
import { StationMapView } from "@/src/components/StationMapView";
import { StationSheet } from "@/src/components/StationSheet";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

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
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  const loadStations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getStations({
        q: q.trim() || undefined,
        available: availableOnly || undefined,
      });
      setStations(data.stations);
      setBrands(data.brands);
    } catch (e) {
      setError(e instanceof Error ? e.message : "İstasyonlar yüklenemedi");
    } finally {
      setLoading(false);
    }
  }, [q, availableOnly]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadStations();
    }, 250);
    return () => clearTimeout(t);
  }, [loadStations]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const next = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      };
      setUserCoords(next);
      setRegion({
        latitude: next.lat,
        longitude: next.lng,
        latitudeDelta: 0.35,
        longitudeDelta: 0.35,
      });
    })().catch(() => undefined);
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

  const countLabel = useMemo(() => {
    if (loading) return "Yükleniyor…";
    return `${stations.length.toLocaleString("tr-TR")} istasyon`;
  }, [loading, stations.length]);

  return (
    <View style={styles.root}>
      <StationMapView
        stations={stations}
        region={region}
        onRegionChangeComplete={setRegion}
        selectedId={selected?.id ?? null}
        onSelect={setSelected}
        userCoords={userCoords}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <View style={styles.card}>
          <View style={styles.brandRow}>
            <Text style={styles.brand}>
              Socket<Text style={{ color: colors.accent }}>Type</Text>
            </Text>
            <Pressable
              style={styles.accountBtn}
              onPress={() => router.push("/auth")}
            >
              <Text style={styles.accountText}>
                {user ? user.name.trim().charAt(0).toLocaleUpperCase("tr-TR") : "Giriş"}
              </Text>
            </Pressable>
          </View>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="İstasyon veya marka ara"
            placeholderTextColor={colors.muted}
            style={styles.search}
          />
          <View style={styles.filterRow}>
            <Pressable
              onPress={() => setAvailableOnly((v) => !v)}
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
              <Text style={styles.countMuted}>
                {brands.length} marka
              </Text>
            ) : null}
          </View>
        </View>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </View>

      {loading && stations.length === 0 ? (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}

      {selected ? (
        <StationSheet
          station={selected}
          detail={detail}
          loading={detailLoading}
          isFavorite={favorites.includes(selected.id)}
          loggedIn={Boolean(user)}
          onClose={() => setSelected(null)}
          onToggleFavorite={() => void toggleFavorite(selected.id)}
          onRequireAuth={() => router.push("/auth")}
        />
      ) : null}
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
    borderRadius: 18,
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
  },
  brand: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.4,
  },
  accountBtn: {
    minWidth: 44,
    height: 36,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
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
});
