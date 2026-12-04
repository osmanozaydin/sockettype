import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

const ACCOUNT_LINKS = [
  { href: "/(tabs)/settings/profile", title: "Profil", subtitle: "İsim ve şifre" },
  {
    href: "/(tabs)/settings/vehicles",
    title: "Araçlarım",
    subtitle: "Ekle, sil, yönet",
  },
  {
    href: "/(tabs)/settings/route-defaults",
    title: "Rota varsayılanları",
    subtitle: "Varış ve istasyon şarj hedefleri",
  },
  {
    href: "/(tabs)/settings/favorite-brands",
    title: "Favori şarj firmaları",
    subtitle: "Haritada öncelikli markalar",
  },
] as const;

const PUBLIC_LINKS = [
  {
    href: "/news",
    title: "EV Haberleri",
    subtitle: "Platform gündemi",
  },
  {
    href: "/legal/kullanim-kosullari",
    title: "Kullanım koşulları",
    subtitle: "Sözleşmeler ve politikalar",
  },
  {
    href: "/legal/gizlilik",
    title: "Gizlilik politikası",
    subtitle: "Veri işleme bilgilendirmesi",
  },
  {
    href: "/legal/cerez",
    title: "Çerez politikası",
    subtitle: "Web çerez tercihleri",
  },
] as const;

export default function SettingsHub() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets, 16),
        },
      ]}
    >
      <Text style={styles.eyebrow}>Hesap</Text>
      <Text style={styles.title}>Ayarlar</Text>
      {user ? (
        <Text style={styles.sub}>
          {user.name} · {user.email}
        </Text>
      ) : (
        <Text style={styles.sub}>Giriş yaparak ayarlarını yönet.</Text>
      )}

      {!user ? (
        <Pressable style={styles.primaryBtn} onPress={() => router.push("/auth")}>
          <Text style={styles.primaryBtnText}>Giriş yap</Text>
        </Pressable>
      ) : (
        <>
          {ACCOUNT_LINKS.map((link) => (
            <Pressable
              key={link.href}
              style={styles.row}
              onPress={() => router.push(link.href as never)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{link.title}</Text>
                <Text style={styles.rowSub}>{link.subtitle}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
          <Pressable style={styles.logoutBtn} onPress={() => void logout()}>
            <Text style={styles.logoutText}>Çıkış yap</Text>
          </Pressable>
        </>
      )}

      <Text style={styles.section}>Platform</Text>
      {PUBLIC_LINKS.map((link) => (
        <Pressable
          key={link.href}
          style={styles.row}
          onPress={() => router.push(link.href as never)}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{link.title}</Text>
            <Text style={styles.rowSub}>{link.subtitle}</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}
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
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
  },
  sub: { marginTop: 6, marginBottom: 18, color: colors.muted },
  section: {
    marginTop: 18,
    marginBottom: 10,
    fontSize: 12,
    fontWeight: "800",
    color: colors.muted,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#fff",
    padding: 14,
    marginBottom: 10,
  },
  rowTitle: { fontWeight: "800", color: colors.ink, fontSize: 16 },
  rowSub: { marginTop: 2, color: colors.muted, fontSize: 13 },
  chevron: { fontSize: 24, color: colors.muted, fontWeight: "300" },
  primaryBtn: {
    borderRadius: 16,
    backgroundColor: colors.accent,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 8,
  },
  primaryBtnText: { color: "#fff", fontWeight: "800" },
  logoutBtn: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFF1EB",
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutText: { color: colors.danger, fontWeight: "800" },
});
