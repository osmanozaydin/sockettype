import { Tabs } from "expo-router";
import { colors } from "@/src/theme";

/**
 * Sosyal "uygulama içinde uygulama" — kendi alt sekmeleri parent GlassTabBar
 * üzerinden yönetilir; burada tab bar gizli.
 */
export default function SocialLayout() {
  return (
    <Tabs
      tabBar={() => null}
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Akış" }} />
      <Tabs.Screen name="discover" options={{ title: "Keşfet" }} />
      <Tabs.Screen name="create" options={{ title: "Paylaş" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
      <Tabs.Screen
        name="u/[username]"
        options={{ href: null, title: "Profil" }}
      />
    </Tabs>
  );
}
