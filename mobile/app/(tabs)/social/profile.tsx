import { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function SocialProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [profile, setProfile] = useState<Awaited<
    ReturnType<typeof api.getSocialProfile>
  > | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!user) {
      setProfile(null);
      return;
    }
    setLoading(true);
    try {
      const key = user.username || user.id;
      setProfile(await api.getSocialProfile(key));
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!user) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.title}>Profil</Text>
        <Text style={styles.sub}>ST Sosyal için giriş yap.</Text>
        <Pressable style={styles.btn} onPress={() => router.push("/auth")}>
          <Text style={styles.btnText}>Giriş yap</Text>
        </Pressable>
      </View>
    );
  }

  const p = profile?.profile;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: glassTabClearance(insets) + 24,
        paddingHorizontal: 16,
      }}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void load()} />
      }
    >
      <Text style={styles.title}>{p?.name ?? user.name}</Text>
      <Text style={styles.sub}>@{p?.username ?? user.username ?? "user"}</Text>
      {p?.bio ? <Text style={styles.bio}>{p.bio}</Text> : null}
      <Text style={styles.stats}>
        {p?.postsCount ?? 0} gönderi · {p?.followersCount ?? 0} takipçi ·{" "}
        {p?.followingCount ?? 0} takip
      </Text>

      <View style={{ gap: 10, marginTop: 18 }}>
        {(profile?.posts ?? []).map((post) => (
          <View key={post.id} style={styles.card}>
            <Text style={styles.postText}>{post.text}</Text>
            <Text style={styles.like}>♥ {post.likeCount}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  title: { letterSpacing: -0.8,
    fontSize: 32, fontWeight: "600", color: colors.ink },
  sub: { marginTop: 6, color: colors.muted, fontWeight: "600" },
  bio: { marginTop: 12, color: colors.ink, lineHeight: 20 },
  stats: { marginTop: 14, color: colors.muted, fontWeight: "700" },
  btn: {
    marginTop: 18,
    backgroundColor: colors.social,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  btnText: { color: "#fff", fontWeight: "600" },
  card: {
    backgroundColor: colors.elevated,
    borderRadius: 18,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  postText: { color: colors.ink, lineHeight: 20 },
  like: { marginTop: 8, color: colors.social, fontWeight: "600" },
});
