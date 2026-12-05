import { Feather } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { PostBrandTag, PostStationTag } from "@/src/api/types";
import { colors, eyebrow, hexA, radius } from "@/src/theme";

export const MAX_TAGS = 3;

type Row =
  | { kind: "head"; key: string; label: string }
  | { kind: "station"; key: string; item: PostStationTag }
  | { kind: "brand"; key: string; item: PostBrandTag };

/** Seçili istasyon / firma etiketleri (kaldırılabilir çipler). */
export function TagChips({
  stations,
  brands,
  onRemoveStation,
  onRemoveBrand,
}: {
  stations: PostStationTag[];
  brands: PostBrandTag[];
  onRemoveStation: (id: number) => void;
  onRemoveBrand: (id: string) => void;
}) {
  if (!stations.length && !brands.length) return null;
  return (
    <View style={styles.chips}>
      {stations.map((s) => (
        <Pressable key={`s${s.id}`} style={styles.chip} onPress={() => onRemoveStation(s.id)}>
          <Feather name="map-pin" size={11} color={colors.social} />
          <Text style={styles.chipText} numberOfLines={1}>
            {s.name}
          </Text>
          <Feather name="x" size={12} color={colors.faint} />
        </Pressable>
      ))}
      {brands.map((b) => (
        <Pressable key={`b${b.id}`} style={styles.chip} onPress={() => onRemoveBrand(b.id)}>
          <Feather name="briefcase" size={11} color={colors.social} />
          <Text style={styles.chipText}>{b.name}</Text>
          <Feather name="x" size={12} color={colors.faint} />
        </Pressable>
      ))}
    </View>
  );
}

/** İstasyon ve şarj firması etiketleme seçicisi (yakındakiler + arama). */
export function TagPicker({
  visible,
  onClose,
  stations,
  brands,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  stations: PostStationTag[];
  brands: PostBrandTag[];
  onChange: (next: { stations: PostStationTag[]; brands: PostBrandTag[] }) => void;
}) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ stations: PostStationTag[]; brands: PostBrandTag[] }>({
    stations: [],
    brands: [],
  });
  const [loading, setLoading] = useState(false);
  const geo = useRef<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        if (!geo.current) {
          const perm = await Location.getForegroundPermissionsAsync();
          if (perm.granted) {
            const pos = await Location.getLastKnownPositionAsync();
            if (pos) geo.current = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          }
        }
        const r = await api.searchTags(q.trim(), geo.current);
        if (!cancelled) setResults(r);
      } catch {
        if (!cancelled) setResults({ stations: [], brands: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q, visible]);

  const toggleStation = (s: PostStationTag) => {
    const on = stations.some((x) => x.id === s.id);
    if (!on && stations.length >= MAX_TAGS) return;
    onChange({
      stations: on ? stations.filter((x) => x.id !== s.id) : [...stations, s],
      brands,
    });
  };
  const toggleBrand = (b: PostBrandTag) => {
    const on = brands.some((x) => x.id === b.id);
    if (!on && brands.length >= MAX_TAGS) return;
    onChange({ stations, brands: on ? brands.filter((x) => x.id !== b.id) : [...brands, b] });
  };

  const rows: Row[] = [];
  if (results.brands.length) {
    rows.push({ kind: "head", key: "hb", label: "Şarj firmaları" });
    results.brands.forEach((b) => rows.push({ kind: "brand", key: `b${b.id}`, item: b }));
  }
  if (results.stations.length) {
    rows.push({
      kind: "head",
      key: "hs",
      label: q.trim() ? "İstasyonlar" : "Yakındaki istasyonlar",
    });
    results.stations.forEach((s) => rows.push({ kind: "station", key: `s${s.id}`, item: s }));
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={styles.head}>
          <View style={{ width: 60 }} />
          <Text style={styles.title}>İstasyon / firma etiketle</Text>
          <Pressable onPress={onClose} hitSlop={8} style={{ width: 60, alignItems: "flex-end" }}>
            <Text style={styles.done}>Bitti</Text>
          </Pressable>
        </View>
        <View style={styles.searchBox}>
          <Feather name="search" size={15} color={colors.faint} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="İstasyon ya da firma ara"
            placeholderTextColor={colors.faint}
            style={styles.searchInput}
            autoCorrect={false}
            returnKeyType="search"
          />
          {loading ? <ActivityIndicator size="small" color={colors.social} /> : null}
        </View>
        <Text style={styles.hint}>
          En fazla {MAX_TAGS} istasyon ve {MAX_TAGS} firma etiketleyebilirsin.
        </Text>
        <TagChips
          stations={stations}
          brands={brands}
          onRemoveStation={(id) => onChange({ stations: stations.filter((s) => s.id !== id), brands })}
          onRemoveBrand={(id) => onChange({ stations, brands: brands.filter((b) => b.id !== id) })}
        />
        <FlatList
          data={rows}
          keyExtractor={(r) => r.key}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}
          ListEmptyComponent={
            loading ? undefined : <Text style={styles.empty}>Sonuç yok</Text>
          }
          renderItem={({ item: row }) => {
            if (row.kind === "head") {
              return <Text style={[eyebrow, { marginTop: 16, marginBottom: 6 }]}>{row.label}</Text>;
            }
            const on =
              row.kind === "station"
                ? stations.some((x) => x.id === row.item.id)
                : brands.some((x) => x.id === row.item.id);
            return (
              <Pressable
                style={[styles.row, on && styles.rowOn]}
                onPress={() =>
                  row.kind === "station" ? toggleStation(row.item) : toggleBrand(row.item)
                }
              >
                <Feather
                  name={row.kind === "station" ? "map-pin" : "briefcase"}
                  size={15}
                  color={colors.social}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {row.item.name}
                  </Text>
                  {row.kind === "station" && row.item.brand ? (
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {row.item.brand}
                    </Text>
                  ) : null}
                </View>
                <Feather
                  name={on ? "check-circle" : "circle"}
                  size={18}
                  color={on ? colors.social : colors.line3}
                />
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  title: { fontSize: 16, fontWeight: "600", color: colors.ink },
  done: { fontSize: 15, fontWeight: "600", color: colors.social },
  searchBox: {
    marginHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  hint: { marginHorizontal: 16, marginTop: 8, fontSize: 12, color: colors.faint },
  empty: { marginTop: 32, textAlign: "center", color: colors.muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    marginBottom: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  rowOn: { borderColor: hexA(colors.social, 0.35), backgroundColor: hexA(colors.social, 0.06) },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  rowSub: { marginTop: 1, fontSize: 12, color: colors.muted },
  chips: { marginHorizontal: 16, marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    maxWidth: "100%",
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: hexA(colors.social, 0.3),
    backgroundColor: hexA(colors.social, 0.08),
  },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.ink, flexShrink: 1 },
});
