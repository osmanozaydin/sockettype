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
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: glassTabClearance(insets) + 24,
        paddingHorizontal: 20,
      }}
    >
      <Image
        source={require("../../assets/logo-sm.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.eyebrow}>SocketType Platform</Text>
      <Text style={styles.title}>
        Şarj.{"\n"}Haber.{"\n"}Sosyal.
      </Text>
      <Text style={styles.copy}>
        Tek kapıdan haritaya, haberlere ve ST Sosyal’e geç.
      </Text>

      <View style={styles.hero}>
        <LinearGradient
          colors={["#0B1B33", "#0A6EFF", "#14B8A6"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.heroEyebrow}>Bugün nereye?</Text>
        <Text style={styles.heroTitle}>İstediğin dünyaya tek dokunuş.</Text>
      </View>

      <Pressable
        style={styles.card}
        onPress={() => router.navigate("/(tabs)/map" as never)}
      >
        <LinearGradient
          colors={["#0A6EFF", "#00B3A4"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.cardBar}
        />
        <Text style={styles.cardTitle}>Harita & Rota</Text>
        <Text style={styles.cardCopy}>
          Şarj istasyonlarını keşfet, akıllı rota planla.
        </Text>
        <Text style={styles.cardCta}>Gir →</Text>
      </Pressable>

      <Pressable style={styles.card} onPress={() => router.push("/news" as never)}>
        <LinearGradient
          colors={["#1A2332", "#35507A"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.cardBar}
        />
        <Text style={styles.cardTitle}>EV Haberleri</Text>
        <Text style={styles.cardCopy}>Elektrikli araç gündemini oku.</Text>
        <Text style={styles.cardCta}>Gir →</Text>
      </Pressable>

      <Pressable
        style={styles.card}
        onPress={() => router.navigate("/(tabs)/social" as never)}
      >
        <LinearGradient
          colors={["#C2410C", "#EA580C"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.cardBar}
        />
        <Text style={styles.cardTitle}>ST Sosyal</Text>
        <Text style={styles.cardCopy}>Paylaş, takip et, hikaye at.</Text>
        <Text style={styles.cardCta}>Gir →</Text>
      </Pressable>

      <Pressable onPress={() => router.push("/legal/kullanim-kosullari" as never)}>
        <Text style={styles.legal}>Kullanım · Gizlilik · Çerez</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  logo: { width: 160, height: 36, marginBottom: 18 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.accent,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 10,
    fontSize: 42,
    lineHeight: 44,
    fontWeight: "900",
    color: colors.ink,
  },
  copy: {
    marginTop: 12,
    fontSize: 15,
    lineHeight: 22,
    color: colors.muted,
    maxWidth: 320,
  },
  hero: {
    marginTop: 22,
    marginBottom: 14,
    borderRadius: 28,
    overflow: "hidden",
    padding: 22,
    minHeight: 150,
    justifyContent: "flex-end",
  },
  heroEyebrow: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
    textTransform: "uppercase",
  },
  heroTitle: {
    marginTop: 10,
    color: "#fff",
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 22,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    marginBottom: 12,
  },
  cardBar: { width: 56, height: 5, borderRadius: 99, marginBottom: 14 },
  cardTitle: { fontSize: 20, fontWeight: "800", color: colors.ink },
  cardCopy: { marginTop: 6, color: colors.muted, fontSize: 14, lineHeight: 20 },
  cardCta: { marginTop: 14, color: colors.accent, fontWeight: "800" },
  legal: {
    marginTop: 20,
    textAlign: "center",
    color: colors.muted,
    fontSize: 13,
    fontWeight: "600",
  },
});
