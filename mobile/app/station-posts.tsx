import { Feather } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { api } from "@/src/api/client";
import { PostList } from "@/src/components/social/PostList";
import { colors, radius } from "@/src/theme";

/** Bir istasyonun ya da firmanın etiketlendiği gönderiler. */
export default function TaggedPostsScreen() {
  const router = useRouter();
  const { station, brand, label } = useLocalSearchParams<{ station?: string; brand?: string; label?: string }>();
  const stationId = station ? Number(station) : undefined;
  const load = useCallback(
    () => api.getSocialPosts(stationId ? { station: stationId } : { brand: brand ?? "" }).then((d) => d.posts),
    [stationId, brand],
  );
  return (
    <>
      <Stack.Screen options={{ title: label ?? (stationId ? "İstasyon" : "Firma") }} />
      <PostList
        load={load}
        emptyTitle="Henüz gönderi yok"
        emptyCopy="Paylaşım yaparken istasyon ya da firmayı etiketleyerek ilk gönderiyi sen oluştur."
        header={
          stationId ? (
            <Pressable
              style={styles.mapBtn}
              onPress={() => router.push({ pathname: "/(tabs)/map", params: { station: String(stationId) } } as never)}
            >
              <Feather name="map" size={15} color={colors.ink} />
              <Text style={styles.mapText}>İstasyonu haritada aç</Text>
            </Pressable>
          ) : null
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  mapBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  mapText: { fontSize: 14, fontWeight: "600", color: colors.ink },
});
