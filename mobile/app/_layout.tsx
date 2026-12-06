import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/src/context/AuthContext";
import { CallProvider } from "@/src/context/CallContext";
import { RouteBridgeProvider } from "@/src/context/RouteBridgeContext";
import { colors } from "@/src/theme";

export default function RootLayout() {
  return (
    <AuthProvider>
      <CallProvider>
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
          <Stack.Screen name="post/[id]" options={{ title: "Gönderi" }} />
          <Stack.Screen name="station-posts" options={{ title: "Gönderiler" }} />
          <Stack.Screen name="saved" options={{ title: "Kaydedilenler" }} />
          <Stack.Screen name="notifications" options={{ title: "Bildirimler" }} />
          <Stack.Screen name="follows" options={{ title: "Takip" }} />
          <Stack.Screen name="blocked" options={{ title: "Engellenenler" }} />
          <Stack.Screen name="privacy" options={{ title: "Gizlilik" }} />
          <Stack.Screen name="admin/index" options={{ title: "Admin paneli" }} />
          <Stack.Screen name="admin/reports" options={{ title: "Şikayetler" }} />
          <Stack.Screen name="admin/social" options={{ title: "ST Sosyal" }} />
          <Stack.Screen name="admin/users" options={{ title: "Kullanıcılar" }} />
          <Stack.Screen name="admin/news" options={{ title: "Haberler" }} />
          <Stack.Screen name="admin/routes" options={{ title: "Rotalar" }} />
          <Stack.Screen name="admin/brands" options={{ title: "Firmalar" }} />
          <Stack.Screen name="admin/favorites" options={{ title: "Favoriler" }} />
          <Stack.Screen name="admin/llm-logs" options={{ title: "LLM logları" }} />
          <Stack.Screen name="admin/settings" options={{ title: "Uygulama ayarları" }} />
          <Stack.Screen name="messages/index" options={{ title: "Mesajlar" }} />
          <Stack.Screen name="messages/[id]" options={{ title: "" }} />
          <Stack.Screen name="forgot-password" options={{ presentation: "modal", title: "Şifremi unuttum" }} />
          <Stack.Screen name="delete-account" options={{ title: "Hesabı sil" }} />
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
      </CallProvider>
    </AuthProvider>
  );
}
