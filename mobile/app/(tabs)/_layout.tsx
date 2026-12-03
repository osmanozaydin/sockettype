import { Tabs } from "expo-router";
import { GlassTabBar } from "@/src/components/GlassTabBar";
import { colors } from "@/src/theme";

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Harita" }} />
      <Tabs.Screen name="routes" options={{ title: "Rotalar" }} />
      <Tabs.Screen name="settings" options={{ title: "Ayarlar", headerShown: false }} />
    </Tabs>
  );
}
