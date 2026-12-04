import { Stack } from "expo-router";
import { colors } from "@/src/theme";

export default function SettingsStackLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerShadowVisible: false,
        headerTransparent: false,
        headerLargeTitle: false,
        headerStyle: {
          backgroundColor: colors.bg,
        },
        headerTitleStyle: {
          fontWeight: "600",
          fontSize: 17,
          color: colors.ink,
        },
        headerTitleAlign: "center",
        contentStyle: {
          backgroundColor: colors.bg,
        },
      }}
    >
      <Stack.Screen name="index" options={{ title: "Ayarlar", headerShown: false }} />
      <Stack.Screen name="profile" options={{ title: "Profil" }} />
      <Stack.Screen name="vehicles" options={{ title: "Araçlarım" }} />
      <Stack.Screen
        name="route-defaults"
        options={{ title: "Rota varsayılanları" }}
      />
      <Stack.Screen
        name="favorite-brands"
        options={{ title: "Favori firmalar" }}
      />
    </Stack>
  );
}
