import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, eyebrow, hexA, mono, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type FeatherName = keyof typeof Feather.glyphMap;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const go = (href: string) => router.navigate(href as never);

  const quick: { label: string; icon: FeatherName; href: string }[] = [
    { label: "Rotalarım", icon: "bookmark", href: "/(tabs)/routes" },
    { label: "Araçlarım", icon: "battery-charging", href: "/(tabs)/settings/vehicles" },
    { label: "Favori firmalar", icon: "star", href: "/(tabs)/settings/favorite-brands" },
  ];

  const modules: {
    title: string;
    tag: string;
    copy: string;
    icon: FeatherName;
    tone: string;
    onPress: () => void;
  }[] = [
    {
      title: "Harita ve rota",
      tag: "Harita",
      copy: "İstasyonları keşfet, menziline göre durak planla.",
      icon: "map-pin",
      tone: colors.accent,
      onPress: () => go("/(tabs)/map"),
    },
    {
      title: "EV haberleri",
      tag: "Gündem",
      copy: "Elektrikli araç dünyasından seçilmiş haberler.",
      icon: "book-open",
      tone: colors.news,
      onPress: () => router.push("/news" as never),
    },
    {
      title: "ST Sosyal",
      tag: "Topluluk",
      copy: "Yolculuklarını paylaş, sürücüleri takip et.",
      icon: "users",
      tone: colors.social,
      onPress: () => go("/(tabs)/social"),
    },
  ];

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 10,
        paddingBottom: glassTabClearance(insets) + 24,
        paddingHorizontal: 16,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Topbar */}
      <View style={styles.topbar}>
        <View style={styles.brand}>
          <Image
            source={require("../../assets/mark-relay.png")}
            style={styles.mark}
            resizeMode="contain"
          />
          <Text style={styles.brandText}>SocketType</Text>
        </View>
        <Pressable
          onPress={() => go("/(tabs)/settings")}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          hitSlop={6}
        >
          <Feather name="user" size={16} color={colors.ink} />
        </Pressable>
      </View>

      {/* Hero */}
      <View style={styles.hero}>
        <View style={styles.badge}>
          <View style={styles.liveDot} />
          <Text style={styles.badgeText}>Canlı istasyon verisi</Text>
        </View>
        <Text style={styles.title}>
          Elektrikli yolculuğun{"\n"}
          <Text style={styles.titleMuted}>tek kontrol paneli.</Text>
        </Text>
        <Text style={styles.copy}>
          Şarj istasyonlarını bul, menziline göre rota çiz, gündemi ve
          topluluğu takip et.
        </Text>

        <Pressable
          style={({ pressed }) => [styles.search, pressed && styles.pressed]}
          onPress={() => go("/(tabs)/map?plan=1")}
        >
          <Feather name="search" size={15} color={colors.faint} />
          <Text style={styles.searchText}>Nereye gidiyorsun?</Text>
          <View style={styles.kbd}>
            <Feather name="corner-down-left" size={11} color={colors.faint} />
          </View>
        </Pressable>

        <View style={styles.ctaRow}>
          <Pressable
            style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}
            onPress={() => go("/(tabs)/map?plan=1")}
          >
            <Feather name="navigation" size={15} color={colors.onAccent} />
            <Text style={styles.btnPrimaryText}>Rota planla</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.btnGhost, pressed && styles.btnGhostPressed]}
            onPress={() => go("/(tabs)/map")}
          >
            <Text style={styles.btnGhostText}>İstasyonlar</Text>
            <Feather name="arrow-right" size={15} color={colors.ink} />
          </Pressable>
        </View>
      </View>

      {/* Quick actions */}
      <View style={styles.quick}>
        {quick.map((q, i) => (
          <Pressable
            key={q.label}
            onPress={() => go(q.href)}
            style={({ pressed }) => [
              styles.quickCell,
              i > 0 && styles.quickDivider,
              pressed && { backgroundColor: colors.surface3 },
            ]}
          >
            <Feather name={q.icon} size={16} color={colors.ink} />
            <Text style={styles.quickLabel} numberOfLines={1}>
              {q.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Modules card */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Modüller</Text>
          <Text style={eyebrow}>03</Text>
        </View>
        {modules.map((m, i) => (
          <Pressable
            key={m.title}
            onPress={m.onPress}
            style={({ pressed }) => [
              styles.row,
              i < modules.length - 1 && styles.rowDivider,
              pressed && { backgroundColor: colors.surface3 },
            ]}
          >
            <View
              style={[
                styles.tile,
                { backgroundColor: hexA(m.tone, 0.11), borderColor: hexA(m.tone, 0.2) },
              ]}
            >
              <Feather name={m.icon} size={16} color={m.tone} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.rowTop}>
                <Text style={styles.rowTitle}>{m.title}</Text>
                <Text style={eyebrow}>{m.tag}</Text>
              </View>
              <Text style={styles.rowCopy} numberOfLines={1}>
                {m.copy}
              </Text>
            </View>
            <Feather name="arrow-up-right" size={16} color={colors.faint} />
          </Pressable>
        ))}
      </View>

      <Pressable onPress={() => router.push("/legal/kullanim-kosullari" as never)}>
        <Text style={styles.legal}>KULLANIM · GİZLİLİK · ÇEREZ</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  pressed: { opacity: 0.85 },
  topbar: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  mark: { width: 26, height: 26 },
  brandText: {
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: -0.4,
    color: colors.ink,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    ...shadow.sm,
  },
  hero: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 20,
    ...shadow.sm,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: hexA(colors.teal, 0.22),
    backgroundColor: hexA(colors.teal, 0.12),
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.teal },
  badgeText: { fontSize: 11.5, fontWeight: "500", color: colors.teal },
  title: {
    marginTop: 16,
    fontSize: 30,
    lineHeight: 33,
    fontWeight: "700",
    letterSpacing: -1,
    color: colors.ink,
  },
  titleMuted: { color: colors.faint },
  copy: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
  },
  search: {
    marginTop: 18,
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 1,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sunken,
  },
  searchText: { flex: 1, fontSize: 14, color: colors.faint },
  kbd: {
    width: 22,
    height: 20,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface2,
  },
  ctaRow: { marginTop: 10, flexDirection: "row", gap: 8 },
  btnPrimary: {
    flex: 1,
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.ink,
    ...shadow.sm,
  },
  btnPrimaryText: { color: colors.onAccent, fontSize: 14, fontWeight: "600" },
  btnGhost: {
    flex: 1,
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    ...shadow.sm,
  },
  btnGhostPressed: { backgroundColor: colors.surface3 },
  btnGhostText: { color: colors.ink, fontSize: 14, fontWeight: "500" },
  quick: {
    marginTop: 12,
    flexDirection: "row",
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  quickCell: {
    flex: 1,
    alignItems: "center",
    gap: 7,
    paddingVertical: 14,
  },
  quickDivider: { borderLeftWidth: 1, borderLeftColor: colors.line },
  quickLabel: { fontSize: 12, fontWeight: "500", color: colors.ink2 },
  card: {
    marginTop: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
    ...shadow.sm,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cardTitle: { fontSize: 13.5, fontWeight: "600", color: colors.ink, letterSpacing: -0.1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.ink, letterSpacing: -0.2 },
  rowCopy: { marginTop: 2, fontSize: 12.5, color: colors.muted },
  legal: {
    marginTop: 24,
    textAlign: "center",
    color: colors.faint,
    fontSize: 10.5,
    letterSpacing: 0.9,
    fontFamily: mono,
  },
});
