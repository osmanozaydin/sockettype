import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { BlockedUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { colors } from "@/src/theme";

export default function BlockedScreen() {
  const router = useRouter();
  const [users, setUsers] = useState<BlockedUser[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getBlocked()
      .then((d) => !cancelled && setUsers(d.users))
      .catch(() => !cancelled && setUsers([]));
    return () => {
      cancelled = true;
    };
  }, []);

  if (users === null) return <ActivityIndicator style={{ marginTop: 40 }} color={colors.muted} />;

  return (
    <FlatList
      data={users}
      keyExtractor={(u) => u.id}
      contentContainerStyle={{ padding: 14 }}
      ListHeaderComponent={
        <Text style={styles.copy}>
          Engellediğin kişiler seni göremez, takip edemez ve mesaj gönderemez. Engellendiklerine dair bildirim almazlar.
        </Text>
      }
      ListEmptyComponent={<Text style={styles.empty}>Kimseyi engellemedin.</Text>}
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Pressable
            style={styles.person}
            onPress={() => router.push({ pathname: "/user/[username]", params: { username: item.username } } as never)}
          >
            <Avatar name={item.name} src={item.avatarUrl} size={40} />
            <Text style={styles.name}>@{item.username}</Text>
          </Pressable>
          <Pressable
            style={styles.btn}
            onPress={() =>
              api
                .setBlocked(item.id, false)
                .then(() => setUsers((x) => (x ?? []).filter((u) => u.id !== item.id)))
                .catch(() => undefined)
            }
          >
            <Text style={styles.btnText}>Engeli kaldır</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  copy: { fontSize: 13.5, lineHeight: 19, color: colors.muted, marginBottom: 12 },
  empty: { textAlign: "center", color: colors.muted, marginTop: 30 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  btn: { height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  btnText: { fontSize: 13, fontWeight: "600", color: colors.ink },
});
