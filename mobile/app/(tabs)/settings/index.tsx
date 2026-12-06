import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "@/src/components/social/Avatar";
import { AccountNotices } from "@/src/components/account/AccountNotices";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, hexA, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type LinkItem = {
  href: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Feather.glyphMap;
  tint: string;
};

const ACCOUNT_LINKS: LinkItem[] = [
  {
    href: "/(tabs)/settings/profile",
    title: "Profil",
    subtitle: "Fotoğraf, kullanıcı adı, biyografi, şifre",
    icon: "user",
    tint: colors.accent,
  },
  {
    href: "/(tabs)/settings/vehicles",
    title: "Araçlarım",
    subtitle: "Ekle, sil, yönet",
    icon: "battery-charging",
    tint: colors.teal,
  },
  {
    href: "/(tabs)/settings/route-defaults",
    title: "Rota varsayılanları",
    subtitle: "Rota tercihi, soket tipi ve şarj hedefleri",
    icon: "sliders",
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

const SOCIAL_LINKS: LinkItem[] = [
  {
    href: "/notifications",
    title: "Bildirimler",
    subtitle: "Beğeni, yorum, takip ve mesajlar",
    icon: "bell",
    tint: colors.social,
  },
  {
    href: "/messages",
    title: "Mesajlar",
    subtitle: "Uçtan uca şifreli sohbetler",
    icon: "lock",
    tint: colors.teal,
  },
  {
    href: "/saved",
    title: "Kaydedilenler",
    subtitle: "Kaydettiğin gönderiler",
    icon: "bookmark",
    tint: colors.accent,
  },
  {
    href: "/privacy",
    title: "Gizlilik",
    subtitle: "Gizli hesap ve takip istekleri",
    icon: "eye-off",
    tint: colors.violet,
  },
  {
    href: "/blocked",
    title: "Engellenenler",
    subtitle: "Engellediğin hesaplar",
    icon: "slash",
    tint: colors.faint,
  },
];

const ADMIN_LINKS: LinkItem[] = [
  {
    href: "/admin",
    title: "Admin paneli",
    subtitle: "Şikayetler, kullanıcılar, haberler ve ayarlar",
    icon: "shield",
    tint: colors.danger,
  },
];

const PUBLIC_LINKS: LinkItem[] = [
  {
    href: "/news",
    title: "EV Haberleri",
    subtitle: "Platform gündemi",
    icon: "book-open",
    tint: colors.news,
  },
  {
    href: "/legal/kullanim-kosullari",
    title: "Kullanım koşulları",
    subtitle: "Sözleşmeler ve politikalar",
    icon: "file-text",
    tint: colors.faint,
  },
  {
    href: "/legal/gizlilik",
    title: "Gizlilik politikası",
    subtitle: "Veri işleme bilgilendirmesi",
    icon: "shield",
    tint: colors.faint,
  },
  {
    href: "/legal/cerez",
    title: "Çerez politikası",
    subtitle: "Web çerez tercihleri",
    icon: "info",
    tint: colors.faint,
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
            pressed && { backgroundColor: colors.tint },
          ]}
          onPress={() => onPress(link.href)}
        >
          <View
            style={[
              styles.rowIcon,
              { backgroundColor: hexA(link.tint, 0.11), borderColor: hexA(link.tint, 0.2) },
            ]}
          >
            <Feather name={link.icon} size={16} color={link.tint} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>{link.title}</Text>
            <Text style={styles.rowSub}>{link.subtitle}</Text>
          </View>
          <Feather name="chevron-right" size={17} color={colors.faint} />
        </Pressable>
      ))}
    </View>
  );
}

export default function SettingsHub() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const go = (href: string) => router.push(href as never);
  const loggedIn = Boolean(user);
  // Doğrulama / kısıtlama durumu sunucuda değişmiş olabilir
  useFocusEffect(
    useCallback(() => {
      if (loggedIn) void refreshUser();
    }, [loggedIn, refreshUser]),
  );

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
          <Pressable
            style={styles.profileMain}
            onPress={() => go("/(tabs)/settings/profile")}
            accessibilityLabel="Profili düzenle"
          >
            <Avatar name={user.name || user.email} src={user.avatarUrl} size={54} />
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName} numberOfLines={1}>
                {user.name}
              </Text>
              <Text style={styles.profileMail} numberOfLines={1}>
                {user.username ? `@${user.username} · ` : ""}
                {user.email}
              </Text>
            </View>
            <Feather name="edit-2" size={16} color={colors.faint} />
          </Pressable>
          <Pressable
            style={styles.socialLink}
            onPress={() => router.navigate("/(tabs)/social/profile" as never)}
          >
            <Feather name="users" size={15} color={colors.social} />
            <Text style={styles.socialLinkText}>ST Sosyal profilimi gör</Text>
            <Feather name="chevron-right" size={16} color={colors.faint} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.guest}>
          <LinearGradient
            colors={[colors.surface, colors.surface]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Feather name="navigation" size={20} color={colors.accent} />
          <Text style={styles.guestTitle}>Rotaların seni bekliyor</Text>
          <Text style={styles.guestCopy}>
            Giriş yaparak araçlarını, favorilerini ve kayıtlı rotalarını yönet.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.push("/auth")}>
            <Text style={styles.primaryBtnText}>Giriş yap</Text>
            <Feather name="arrow-right" size={17} color={colors.onAccent} />
          </Pressable>
        </View>
      )}

      {user ? <AccountNotices user={user} onRefresh={() => void refreshUser()} /> : null}

      {user ? (
        <>
          <Text style={styles.section}>Hesabım</Text>
          <Group items={ACCOUNT_LINKS} onPress={go} />
          <Text style={styles.section}>Sosyal ve güvenlik</Text>
          <Group items={SOCIAL_LINKS} onPress={go} />
          {user.role === "ADMIN" ? (
            <>
              <Text style={styles.section}>Yönetim</Text>
              <Group items={ADMIN_LINKS} onPress={go} />
            </>
          ) : null}
        </>
      ) : null}

      <Text style={styles.section}>Platform</Text>
      <Group items={PUBLIC_LINKS} onPress={go} />

      {user ? (
        <Pressable style={styles.logoutBtn} onPress={() => void logout()}>
          <Feather name="log-out" size={18} color={colors.danger} />
          <Text style={styles.logoutText}>Çıkış yap</Text>
        </Pressable>
      ) : null}
      {user ? (
        <Pressable style={styles.deleteBtn} onPress={() => go("/delete-account")}>
          <Text style={styles.deleteText}>Hesabı kalıcı olarak sil</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  deleteBtn: { marginTop: 14, alignSelf: "center", padding: 8 },
  deleteText: { color: colors.muted, fontSize: 13, textDecorationLine: "underline" },
  root: { flex: 1, backgroundColor: colors.bg },
  eyebrow: { ...eyebrow },
  title: {
    marginTop: 6,
    fontSize: 30,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -1,
  },
  profile: {
    marginTop: 18,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  profileMain: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
  },
  socialLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  socialLinkText: { flex: 1, color: colors.ink, fontWeight: "500", fontSize: 14 },
  profileName: { color: colors.ink, fontSize: 18, fontWeight: "600" },
  profileMail: { marginTop: 2, color: colors.muted, fontSize: 13 },
  guest: {
    marginTop: 18,
    padding: 20,
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
  },
  guestTitle: { marginTop: 12, color: colors.ink, fontSize: 20, fontWeight: "600" },
  guestCopy: { marginTop: 6, color: colors.muted, fontSize: 14, lineHeight: 20 },
  section: {
    ...eyebrow,
    marginTop: 24,
    marginBottom: 8,
    marginLeft: 4,
  },
  group: {
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.surface,
    ...shadow.sm,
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
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontWeight: "600", color: colors.ink, fontSize: 14.5, letterSpacing: -0.2 },
  rowSub: { marginTop: 2, color: colors.muted, fontSize: 12.5 },
  primaryBtn: {
    marginTop: 16,
    flexDirection: "row",
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: colors.onAccent, fontWeight: "600", fontSize: 15 },
  logoutBtn: {
    marginTop: 24,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: "rgba(207,61,54,0.22)",
    backgroundColor: colors.dangerSoft,
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutText: { color: colors.danger, fontWeight: "600" },
});
