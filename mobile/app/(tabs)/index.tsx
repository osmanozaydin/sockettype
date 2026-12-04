import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
import { colors, gradients, mono } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Tile = {
  key: string;
  eyebrow: string;
  title: string;
  copy: string;
  icon: keyof typeof Ionicons.glyphMap;
  grad: readonly [string, string];
  onPress: () => void;
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const tiles: Tile[] = [
    {
      key: "news",
      eyebrow: "Gündem",
      title: "EV Haberleri",
      copy: "Elektrikli araç dünyasından seçilmiş gelişmeler.",
      icon: "newspaper",
      grad: gradients.news,
      onPress: () => router.push("/news" as never),
    },
    {
      key: "social",
      eyebrow: "Topluluk",
      title: "ST Sosyal",
      copy: "Paylaş, takip et, yolculuğunu anlat.",
      icon: "sparkles",
      grad: gradients.social,
      onPress: () => router.navigate("/(tabs)/social" as never),
    },
  ];

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={["rgba(61,139,255,0.22)", "rgba(31,216,176,0.06)", "transparent"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.8, y: 0.6 }}
        style={styles.ambient}
        pointerEvents="none"
      />
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets) + 24,
          paddingHorizontal: 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image
              source={require("../../assets/mark-dark.png")}
              style={styles.mark}
              resizeMode="contain"
            />
            <Text style={styles.wordmark}>
              Socket<Text style={{ color: colors.teal }}>Type</Text>
            </Text>
          </View>
          <Pressable
            style={styles.headerBtn}
            onPress={() => router.navigate("/(tabs)/settings" as never)}
            accessibilityLabel="Hesap"
          >
            <Ionicons name="person" size={18} color={colors.ink} />
          </Pressable>
        </View>

        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveText}>Türkiye geneli şarj ağı</Text>
        </View>

        <Text style={styles.title}>Şarjı bul.</Text>
        <Text style={styles.title}>Rotayı çiz.</Text>
        <Text style={[styles.title, { color: colors.teal }]}>Yolda kal.</Text>
        <Text style={styles.copy}>
          İstasyonları keşfet, menziline göre rota planla, gündemi takip et ve
          toplulukla paylaş.
        </Text>

        {/* Primary — map */}
        <Pressable
          style={({ pressed }) => [styles.mapCard, pressed && styles.pressed]}
          onPress={() => router.navigate("/(tabs)/map" as never)}
        >
          <LinearGradient
            colors={["#10213D", "#0B1424", "#0A1A1A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.gridLines} pointerEvents="none">
            {[0, 1, 2, 3, 4].map((i) => (
              <View key={i} style={[styles.gridLine, { top: 28 + i * 34 }]} />
            ))}
          </View>

          <View style={styles.mapTop}>
            <Text style={styles.cardEyebrow}>Örnek rota</Text>
            <View style={styles.kmPill}>
              <Text style={styles.kmText}>452 km</Text>
            </View>
          </View>
          <Text style={styles.mapTitle}>
            İstanbul <Text style={{ color: colors.faint }}>→</Text> Ankara
          </Text>

          <View style={styles.timeline}>
            <View style={styles.tlLine} />
            {[
              { k: "A", label: "Başlangıç", val: "%85", tone: "white" },
              { k: "⚡", label: "1. şarj durağı", val: "%22 → %80", tone: "grad" },
              { k: "B", label: "Varış", val: "%31", tone: "teal" },
            ].map((row) => (
              <View key={row.label} style={styles.tlRow}>
                {row.tone === "grad" ? (
                  <LinearGradient colors={gradients.brand} style={styles.tlNode}>
                    <Ionicons name="flash" size={13} color={colors.onAccent} />
                  </LinearGradient>
                ) : (
                  <View
                    style={[
                      styles.tlNode,
                      {
                        backgroundColor:
                          row.tone === "teal" ? colors.teal : colors.white,
                      },
                    ]}
                  >
                    <Text style={styles.tlNodeText}>{row.k}</Text>
                  </View>
                )}
                <Text style={styles.tlLabel}>{row.label}</Text>
                <Text style={styles.tlVal}>{row.val}</Text>
              </View>
            ))}
          </View>

          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.mapCta}
          >
            <Ionicons name="map" size={17} color={colors.onAccent} />
            <Text style={styles.mapCtaText}>Haritayı aç</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.onAccent} />
          </LinearGradient>
        </Pressable>

        <View style={styles.tiles}>
          {tiles.map((t) => (
            <Pressable
              key={t.key}
              onPress={t.onPress}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <LinearGradient
                colors={t.grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tileIcon}
              >
                <Ionicons name={t.icon} size={20} color={colors.white} />
              </LinearGradient>
              <Text style={styles.tileEyebrow}>{t.eyebrow}</Text>
              <Text style={styles.tileTitle}>{t.title}</Text>
              <Text style={styles.tileCopy}>{t.copy}</Text>
              <View style={styles.tileArrow}>
                <Ionicons name="arrow-forward" size={15} color={colors.ink} />
              </View>
            </Pressable>
          ))}
        </View>

        <View style={styles.quickRow}>
          {[
            {
              icon: "git-branch" as const,
              label: "Rotalarım",
              go: () => router.navigate("/(tabs)/routes" as never),
            },
            {
              icon: "car-sport" as const,
              label: "Araçlarım",
              go: () => router.navigate("/(tabs)/settings/vehicles" as never),
            },
            {
              icon: "star" as const,
              label: "Favori firmalar",
              go: () =>
                router.navigate("/(tabs)/settings/favorite-brands" as never),
            },
          ].map((q) => (
            <Pressable
              key={q.label}
              onPress={q.go}
              style={({ pressed }) => [styles.quick, pressed && styles.pressed]}
            >
              <Ionicons name={q.icon} size={18} color={colors.accentStrong} />
              <Text style={styles.quickText} numberOfLines={1}>
                {q.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable onPress={() => router.push("/legal/kullanim-kosullari" as never)}>
          <Text style={styles.legal}>Kullanım · Gizlilik · Çerez</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  ambient: { position: "absolute", top: 0, left: 0, right: 0, height: 420 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 26,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 8 },
  mark: { width: 34, height: 34 },
  wordmark: { color: colors.ink, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 },
  headerBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: colors.line,
  },
  liveBadge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.tealSoft,
    marginBottom: 16,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.teal },
  liveText: { color: colors.teal, fontSize: 12, fontWeight: "700" },
  title: {
    fontSize: 44,
    lineHeight: 47,
    fontWeight: "900",
    color: colors.ink,
    letterSpacing: -1.6,
  },
  copy: {
    marginTop: 14,
    fontSize: 15,
    lineHeight: 23,
    color: colors.muted,
    maxWidth: 340,
  },
  mapCard: {
    marginTop: 26,
    borderRadius: 30,
    overflow: "hidden",
    padding: 20,
    borderWidth: 1,
    borderColor: "rgba(61,139,255,0.28)",
  },
  gridLines: { ...StyleSheet.absoluteFill, opacity: 0.5 },
  gridLine: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  mapTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardEyebrow: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  kmPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  kmText: { color: colors.ink2, fontSize: 12, fontWeight: "700", fontFamily: mono },
  mapTitle: {
    marginTop: 8,
    color: colors.ink,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -0.8,
  },
  timeline: { marginTop: 18, gap: 14 },
  tlLine: {
    position: "absolute",
    left: 13,
    top: 14,
    bottom: 14,
    width: 2,
    backgroundColor: "rgba(61,139,255,0.45)",
  },
  tlRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  tlNode: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  tlNodeText: { color: colors.onAccent, fontWeight: "900", fontSize: 12 },
  tlLabel: { flex: 1, color: colors.ink2, fontSize: 14, fontWeight: "600" },
  tlVal: { color: colors.ink, fontSize: 14, fontWeight: "700", fontFamily: mono },
  mapCta: {
    marginTop: 22,
    height: 52,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  mapCtaText: { color: colors.onAccent, fontWeight: "900", fontSize: 16 },
  tiles: { flexDirection: "row", gap: 12, marginTop: 12 },
  tile: {
    flex: 1,
    borderRadius: 26,
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  tileIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  tileEyebrow: {
    color: colors.faint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  tileTitle: { marginTop: 4, color: colors.ink, fontSize: 18, fontWeight: "800" },
  tileCopy: { marginTop: 6, color: colors.muted, fontSize: 13, lineHeight: 18 },
  tileArrow: {
    marginTop: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.07)",
  },
  quickRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  quick: {
    flex: 1,
    alignItems: "center",
    gap: 8,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  quickText: { color: colors.ink2, fontSize: 12, fontWeight: "700" },
  legal: {
    marginTop: 26,
    textAlign: "center",
    color: colors.faint,
    fontSize: 12,
    fontWeight: "600",
  },
});
