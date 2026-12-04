import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/src/context/AuthContext";
import { colors, gradients } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type LinkItem = {
  href: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
};

const ACCOUNT_LINKS: LinkItem[] = [
  {
    href: "/(tabs)/settings/profile",
    title: "Profil",
    subtitle: "İsim ve şifre",
    icon: "person",
    tint: colors.accent,
  },
  {
    href: "/(tabs)/settings/vehicles",
    title: "Araçlarım",
    subtitle: "Ekle, sil, yönet",
    icon: "car-sport",
    tint: colors.teal,
  },
  {
    href: "/(tabs)/settings/route-defaults",
    title: "Rota varsayılanları",
    subtitle: "Varış ve istasyon şarj hedefleri",
    icon: "speedometer",
    tint: colors.warn,
  },
  {
    href: "/(tabs)/settings/favorite-brands",
    title: "Favori şarj firmaları",
    subtitle: "Haritada öncelikli markalar",
    icon: "star",
    tint: colors.social,
  },
];

const PUBLIC_LINKS: LinkItem[] = [
  {
    href: "/news",
    title: "EV Haberleri",
    subtitle: "Platform gündemi",
    icon: "newspaper",
    tint: "#8B7CFF",
  },
  {
    href: "/legal/kullanim-kosullari",
    title: "Kullanım koşulları",
    subtitle: "Sözleşmeler ve politikalar",
    icon: "document-text",
    tint: colors.muted,
  },
  {
    href: "/legal/gizlilik",
    title: "Gizlilik politikası",
    subtitle: "Veri işleme bilgilendirmesi",
    icon: "shield-checkmark",
    tint: colors.muted,
  },
  {
    href: "/legal/cerez",
    title: "Çerez politikası",
    subtitle: "Web çerez tercihleri",
    icon: "finger-print",
    tint: colors.muted,
  },
];

function Group({
  items,
  onPress,
}: {
  items: LinkItem[];
  onPress: (href: string) => void;
}) {
  return (
    <View style={styles.group}>
      {items.map((link, i) => (
        <Pressable
          key={link.href}
          style={({ pressed }) => [
            styles.row,
            i > 0 && styles.rowDivider,
            pressed && { backgroundColor: "rgba(255,255,255,0.04)" },
          ]}
          onPress={() => onPress(link.href)}
        >
          <View style={[styles.rowIcon, { backgroundColor: `${link.tint}22` }]}>
            <Ionicons name={link.icon} size={17} color={link.tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{link.title}</Text>
            <Text style={styles.rowSub}>{link.subtitle}</Text>
          </View>
          <Ionicons name="chevron-forward" size={17} color={colors.faint} />
        </Pressable>
      ))}
    </View>
  );
}

export default function SettingsHub() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout } = useAuth();
  const go = (href: string) => router.push(href as never);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingBottom: glassTabClearance(insets, 20),
        paddingHorizontal: 16,
      }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.eyebrow}>Hesap</Text>
      <Text style={styles.title}>Ayarlar</Text>

      {user ? (
        <View style={styles.profile}>
          <LinearGradient
            colors={gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </Text>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.profileName} numberOfLines={1}>
              {user.name}
            </Text>
            <Text style={styles.profileMail} numberOfLines={1}>
              {user.email}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.guest}>
          <LinearGradient
            colors={["rgba(61,139,255,0.22)", "rgba(31,216,176,0.08)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="flash" size={22} color={colors.teal} />
          <Text style={styles.guestTitle}>Rotaların seni bekliyor</Text>
          <Text style={styles.guestCopy}>
            Giriş yaparak araçlarını, favorilerini ve kayıtlı rotalarını yönet.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push("/auth")}>
            <Text style={styles.primaryBtnText}>Giriş yap</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.onAccent} />
          </Pressable>
        </View>
      )}

      {user ? (
        <>
          <Text style={styles.section}>Hesabım</Text>
          <Group items={ACCOUNT_LINKS} onPress={go} />
        </>
      ) : null}

      <Text style={styles.section}>Platform</Text>
      <Group items={PUBLIC_LINKS} onPress={go} />

      {user ? (
        <Pressable style={styles.logoutBtn} onPress={() => void logout()}>
          <Ionicons name="log-out-outline" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Çıkış yap</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  eyebrow: {
    color: colors.accentStrong,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 4,
    fontSize: 36,
    fontWeight: "900",
    color: colors.ink,
    letterSpacing: -1,
  },
  profile: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 26,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.onAccent, fontWeight: "900", fontSize: 22 },
  profileName: { color: colors.ink, fontSize: 18, fontWeight: "800" },
  profileMail: { marginTop: 2, color: colors.muted, fontSize: 13 },
  guest: {
    marginTop: 18,
    padding: 20,
    borderRadius: 28,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(61,139,255,0.3)",
  },
  guestTitle: { marginTop: 12, color: colors.ink, fontSize: 20, fontWeight: "800" },
  guestCopy: { marginTop: 6, color: colors.muted, fontSize: 14, lineHeight: 20 },
  section: {
    marginTop: 24,
    marginBottom: 10,
    marginLeft: 4,
    fontSize: 11,
    fontWeight: "800",
    color: colors.faint,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  group: {
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  rowDivider: { borderTopWidth: 1, borderTopColor: colors.line },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontWeight: "700", color: colors.ink, fontSize: 15 },
  rowSub: { marginTop: 2, color: colors.muted, fontSize: 12.5 },
  primaryBtn: {
    marginTop: 16,
    flexDirection: "row",
    gap: 8,
    borderRadius: 16,
    backgroundColor: colors.white,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "800", fontSize: 15 },
  logoutBtn: {
    marginTop: 24,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,93,108,0.25)",
    backgroundColor: colors.dangerSoft,
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutText: { color: colors.danger, fontWeight: "800" },
});
