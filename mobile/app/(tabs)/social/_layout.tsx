import { Stack } from "expo-router";
import { colors } from "@/src/theme";

export default function SocialLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#FFF7F2" },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="discover" />
      <Stack.Screen name="create" />
      <Stack.Screen name="profile" />
    </Stack>
  );
}
