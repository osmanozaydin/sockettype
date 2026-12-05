import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/src/context/AuthContext";
import { RouteBridgeProvider } from "@/src/context/RouteBridgeContext";
import { colors } from "@/src/theme";

export default function RootLayout() {
  return (
    <AuthProvider>
      <RouteBridgeProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShadowVisible: false,
            headerTintColor: colors.ink,
            headerStyle: { backgroundColor: colors.bg },
            headerTitleStyle: { fontWeight: "600", fontSize: 17, color: colors.ink },
            headerTitleAlign: "center",
            headerBackButtonDisplayMode: "minimal",
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="auth"
            options={{
              presentation: "modal",
              title: "Hesap",
            }}
          />
          <Stack.Screen name="news/index" options={{ title: "EV Haberleri" }} />
          <Stack.Screen name="news/[slug]" options={{ title: "Haber" }} />
          <Stack.Screen name="legal/[slug]" options={{ title: "Sözleşme" }} />
          <Stack.Screen name="user/[username]" options={{ headerShown: false }} />
          <Stack.Screen
            name="story/new"
            options={{
              headerShown: false,
              presentation: "fullScreenModal",
              animation: "slide_from_bottom",
              contentStyle: { backgroundColor: "#000" },
            }}
          />
        </Stack>
      </RouteBridgeProvider>
    </AuthProvider>
  );
}
