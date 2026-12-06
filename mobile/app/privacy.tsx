import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { FollowRequestItem } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { colors, radius } from "@/src/theme";

/** Gizli hesap anahtarı ve bekleyen takip istekleri. */
export default function PrivacyScreen() {
  const router = useRouter();
  const { user, setUserLocal } = useAuth();
  const [isPrivate, setIsPrivate] = useState(Boolean(user?.isPrivate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requests, setRequests] = useState<FollowRequestItem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getFollowRequests()
      .then((d) => !cancelled && setRequests(d.requests))
      .catch(() => !cancelled && setRequests([]));
    return () => {
      cancelled = true;
    };
  }, [isPrivate]);

  const save = async (next: boolean) => {
    if (!user) return;
    setSaving(true);
    setError(null);
    setIsPrivate(next);
    try {
      const d = await api.updateProfile({ isPrivate: next });
      setUserLocal({ ...user, ...d.user });
    } catch (e) {
      setIsPrivate(!next);
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setSaving(false);
    }
  };

  const toggle = (next: boolean) => {
    const pending = requests?.length ?? 0;
    if (!next && pending > 0) {
      Alert.alert(
        "Hesabı herkese aç",
        `Bekleyen ${pending} takip isteği otomatik onaylanacak.`,
        [
          { text: "Vazgeç", style: "cancel" },
          { text: "Herkese aç", onPress: () => void save(false) },
        ],
      );
      return;
    }
    void save(next);
  };

  const answer = (r: FollowRequestItem, action: "accept" | "decline") => {
    setBusy(r.id);
    api
      .answerFollowRequest(r.user.id, action)
      .then(() => setRequests((prev) => (prev ?? []).filter((x) => x.id !== r.id)))
      .catch((e) => setError(e instanceof Error ? e.message : "İşlem başarısız"))
      .finally(() => setBusy(null));
  };

  return (
    <FlatList
      data={requests ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      ListHeaderComponent={
        <View>
          <View style={styles.card}>
            <View style={styles.iconWrap}>
              <Feather name="lock" size={17} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Gizli hesap</Text>
              <Text style={styles.copy}>
                Açıkken gönderilerini, hikayelerini ve takip listelerini yalnızca onayladığın takipçiler görür. Yeni
                takip istekleri bildirim olarak gelir.
              </Text>
            </View>
            <Switch
              value={isPrivate}
              disabled={saving}
              onValueChange={toggle}
              trackColor={{ true: colors.violet, false: colors.lineStrong }}
              accessibilityLabel="Gizli hesap"
            />
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Text style={styles.section}>Takip istekleri{requests?.length ? ` · ${requests.length}` : ""}</Text>
          {requests === null ? <ActivityIndicator color={colors.muted} style={{ marginTop: 12 }} /> : null}
        </View>
      }
      ListEmptyComponent={
        requests ? <Text style={styles.empty}>Bekleyen takip isteği yok.</Text> : undefined
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Pressable
            style={styles.person}
            onPress={() => router.push({ pathname: "/user/[username]", params: { username: item.user.username } } as never)}
          >
            <Avatar name={item.user.name} src={item.user.avatarUrl} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>
                @{item.user.username}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {item.user.name}
              </Text>
            </View>
          </Pressable>
          <Pressable
            disabled={busy === item.id}
            onPress={() => answer(item, "accept")}
            style={[styles.btn, styles.btnPrimary]}
            accessibilityLabel={`${item.user.username} isteğini onayla`}
          >
            <Text style={styles.btnPrimaryText}>Onayla</Text>
          </Pressable>
          <Pressable
            disabled={busy === item.id}
            onPress={() => answer(item, "decline")}
            style={styles.btn}
            accessibilityLabel={`${item.user.username} isteğini reddet`}
          >
            <Text style={styles.btnText}>Reddet</Text>
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: "rgba(106,79,224,0.11)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 15.5, fontWeight: "700", color: colors.ink },
  copy: { marginTop: 3, fontSize: 12.5, lineHeight: 17, color: colors.muted },
  error: { marginTop: 10, color: colors.danger, fontSize: 13 },
  section: { marginTop: 24, marginBottom: 6, marginLeft: 4, fontSize: 11, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase", color: colors.faint },
  empty: { marginTop: 14, textAlign: "center", color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12.5, color: colors.muted },
  btn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    justifyContent: "center",
  },
  btnText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  btnPrimary: { backgroundColor: colors.social, borderColor: colors.social },
  btnPrimaryText: { fontSize: 13, fontWeight: "700", color: "#fff" },
});
