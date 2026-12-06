import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { FollowListUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { colors, radius } from "@/src/theme";

export default function FollowsScreen() {
  const params = useLocalSearchParams<{ username: string; type?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const username = String(params.username ?? "");
  const [type, setType] = useState<"followers" | "following">(params.type === "following" ? "following" : "followers");
  const [lists, setLists] = useState<Partial<Record<"followers" | "following", FollowListUser[]>>>({});
  const [q, setQ] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .getFollows(username, type)
      .then((d) => !cancelled && setLists((x) => ({ ...x, [type]: d.users })))
      .catch(() => !cancelled && setLists((x) => ({ ...x, [type]: [] })));
    return () => {
      cancelled = true;
    };
  }, [username, type]);

  const list = lists[type];
  const term = q.trim().toLocaleLowerCase("tr-TR");
  const shown = (list ?? []).filter(
    (u) => !term || u.username.includes(term) || u.name.toLocaleLowerCase("tr-TR").includes(term),
  );

  const toggle = (p: FollowListUser) => {
    if (!user) return router.push("/auth");
    api
      .toggleFollow(p.id)
      .then((r) =>
        setLists((x) => ({
          ...x,
          [type]: (x[type] ?? []).map((u) => (u.id === p.id ? { ...u, following: r.following, requested: Boolean(r.requested) } : u)),
        })),
      )
      .catch(() => undefined);
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: `@${username}` }} />
      <View style={styles.seg}>
        {(
          [
            ["followers", "Takipçiler"],
            ["following", "Takip"],
          ] as const
        ).map(([id, label]) => (
          <Pressable key={id} onPress={() => setType(id)} style={[styles.segBtn, type === id && styles.segOn]}>
            <Text style={[styles.segText, type === id && styles.segTextOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Listede ara"
        placeholderTextColor={colors.faint}
        style={styles.search}
        autoCapitalize="none"
      />
      {list === undefined ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.muted} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(u) => u.id}
          contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {term ? "Eşleşen kişi yok." : type === "following" ? "Henüz kimseyi takip etmiyor." : "Henüz takipçi yok."}
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable
                style={styles.person}
                onPress={() => router.push({ pathname: "/user/[username]", params: { username: item.username } } as never)}
              >
                <Avatar name={item.name} src={item.avatarUrl} size={42} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.username}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {item.bio || item.name}
                  </Text>
                </View>
              </Pressable>
              {!item.isMe ? (
                <Pressable onPress={() => toggle(item)} style={[styles.btn, (item.following || item.requested) && styles.btnGhost]}>
                  <Text style={[styles.btnText, (item.following || item.requested) && { color: colors.ink }]}>
                    {item.following ? "Takiptesin" : item.requested ? "İstek gönderildi" : "Takip et"}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: "row", margin: 14, marginBottom: 8, padding: 3, borderRadius: 12, backgroundColor: colors.sunken },
  segBtn: { flex: 1, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  segOn: { backgroundColor: colors.surface },
  segText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  segTextOn: { color: colors.ink },
  search: {
    marginHorizontal: 14,
    marginBottom: 6,
    height: 40,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
  },
  empty: { textAlign: "center", color: colors.muted, marginTop: 40 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted },
  btn: { height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.social, justifyContent: "center" },
  btnGhost: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 13 },
});
