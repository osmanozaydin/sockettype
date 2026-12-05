import { Feather } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useEffect, useState } from "react";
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
import type { SocialUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { colors, radius } from "@/src/theme";

export type LocationPick = { label: string; lat?: number; lng?: number };

type Suggestion = LocationPick & { hint: string; icon: "navigation" | "zap" | "map-pin" };

function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={10} style={styles.close}>
            <Feather name="x" size={18} color={colors.ink} />
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

/** Konum etiketi: mevcut konum, yakındaki şarj istasyonları, adres araması ya da serbest yazı. */
export function LocationSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (place: LocationPick) => void;
}) {
  return (
    <Sheet visible={visible} title="Konum ekle" onClose={onClose}>
      {visible ? <LocationBody onPick={onPick} /> : null}
    </Sheet>
  );
}

function LocationBody({ onPick }: { onPick: (place: LocationPick) => void }) {
  const [q, setQ] = useState("");
  const [nearby, setNearby] = useState<Suggestion[]>([]);
  const [results, setResults] = useState<Suggestion[]>([]);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const t = setTimeout(() => {
      api
        .geocode(term)
        .then((d) =>
          setResults(
            d.results.slice(0, 8).map((r) => ({
              label: r.label.split(",")[0].trim(),
              hint: r.label,
              lat: r.lat,
              lng: r.lng,
              icon: "map-pin" as const,
            })),
          ),
        )
        .catch(() => setResults([]));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  async function locateMe() {
    setError(null);
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) throw new Error("Konum izni gerekli");
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lng } = pos.coords;
      const [geo] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(
        () => [] as Location.LocationGeocodedAddress[],
      );
      const list: Suggestion[] = [];
      if (geo) {
        const district = geo.district || geo.subregion;
        const city = geo.city || geo.region;
        if (district && city && district !== city) {
          list.push({ label: `${district}, ${city}`, hint: "Bulunduğun yer", lat, lng, icon: "navigation" });
        }
        if (city) list.push({ label: city, hint: "Şehir", lat, lng, icon: "navigation" });
      }
      const stations = await api
        .getStations({ lat, lng, radiusKm: 3 })
        .then((d) => d.stations.slice(0, 6))
        .catch(() => []);
      for (const s of stations) {
        list.push({
          label: s.title,
          hint: `${s.brand} · şarj istasyonu`,
          lat: s.lat,
          lng: s.lng,
          icon: "zap",
        });
      }
      if (!list.length) throw new Error("Yakında bir yer bulunamadı");
      setNearby(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Konum alınamadı");
    } finally {
      setLocating(false);
    }
  }

  const term = q.trim();
  const data = term.length >= 2 ? results : nearby;

  return (
    <>
      <View style={styles.search}>
        <Feather name="search" size={16} color={colors.faint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Yer ara ya da yaz"
          placeholderTextColor={colors.faint}
          style={styles.searchInput}
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={() => term && onPick({ label: term })}
        />
      </View>

      {term ? (
        <Pressable style={styles.row} onPress={() => onPick({ label: term.slice(0, 80) })}>
          <View style={styles.rowIcon}>
            <Feather name="plus" size={16} color={colors.social} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle} numberOfLines={1}>
              “{term}”
            </Text>
            <Text style={styles.rowHint}>Bu adla ekle</Text>
          </View>
        </Pressable>
      ) : (
        <Pressable style={styles.row} onPress={() => void locateMe()} disabled={locating}>
          <View style={styles.rowIcon}>
            {locating ? (
              <ActivityIndicator size="small" color={colors.social} />
            ) : (
              <Feather name="navigation" size={16} color={colors.social} />
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Mevcut konumumu kullan</Text>
            <Text style={styles.rowHint}>Bulunduğun yer ve yakındaki şarj istasyonları</Text>
          </View>
        </Pressable>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <FlatList
        data={data}
        keyExtractor={(item, i) => `${item.label}-${i}`}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => onPick({ label: item.label.slice(0, 80), lat: item.lat, lng: item.lng })}
          >
            <View style={styles.rowIcon}>
              <Feather name={item.icon} size={16} color={colors.ink2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.label}
              </Text>
              <Text style={styles.rowHint} numberOfLines={1}>
                {item.hint}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </>
  );
}

/** Kişi etiketleme: kullanıcı adına göre arama. */
export function MentionSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (user: SocialUser) => void;
}) {
  return (
    <Sheet visible={visible} title="Kişi etiketle" onClose={onClose}>
      {visible ? <MentionBody onPick={onPick} /> : null}
    </Sheet>
  );
}

function MentionBody({ onPick }: { onPick: (user: SocialUser) => void }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<SocialUser[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim().replace(/^@/, "");
    if (!term) return;
    const t = setTimeout(() => {
      setLoading(true);
      api
        .searchUsers(term)
        .then((d) => setUsers(d.users))
        .catch(() => setUsers([]))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim().replace(/^@/, "");
  const list = term ? users : [];

  return (
    <>
      <View style={styles.search}>
        <Feather name="at-sign" size={16} color={colors.faint} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Kullanıcı ara"
          placeholderTextColor={colors.faint}
          style={styles.searchInput}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
        />
        {loading ? <ActivityIndicator size="small" color={colors.faint} /> : null}
      </View>
      <FlatList
        data={list}
        keyExtractor={(u) => u.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={styles.empty}>
            {term ? (loading ? "Aranıyor…" : "Kullanıcı bulunamadı") : "Etiketlemek istediğin kişinin adını yaz"}
          </Text>
        }
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => onPick(item)}>
            <Avatar name={item.name} src={item.avatarUrl} size={38} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{item.username}</Text>
              <Text style={styles.rowHint}>{item.name}</Text>
            </View>
          </Pressable>
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 18,
    paddingBottom: 12,
  },
  title: { fontSize: 17, fontWeight: "700", color: colors.ink },
  close: {
    position: "absolute",
    right: 0,
    top: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.sunken,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 42,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 8,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.sunken,
  },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.ink },
  rowHint: { marginTop: 1, fontSize: 12.5, color: colors.faint },
  error: { color: colors.danger, fontWeight: "600", marginVertical: 6 },
  empty: { textAlign: "center", color: colors.faint, marginTop: 24 },
});
