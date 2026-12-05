import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialPost } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";
import { CommentsSheet } from "./CommentsSheet";
import { PostCard } from "./PostCard";

/** Basit gönderi listesi ekranı (kaydedilenler, istasyon/firma gönderileri). */
export function PostList({
  load,
  emptyTitle,
  emptyCopy,
  header,
  removeOnUnsave,
}: {
  load: () => Promise<SocialPost[]>;
  emptyTitle: string;
  emptyCopy?: string;
  header?: React.ReactElement | null;
  removeOnUnsave?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [posts, setPosts] = useState<SocialPost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setPosts(await load());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yüklenemedi");
      setPosts((p) => p ?? []);
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const like = (post: SocialPost) => {
    if (!user) return router.push("/auth");
    api
      .toggleLike(post.id)
      .then((r) =>
        setPosts((prev) =>
          (prev ?? []).map((p) => (p.id === post.id ? { ...p, likedByMe: r.liked, likeCount: r.likeCount } : p)),
        ),
      )
      .catch(() => undefined);
  };

  if (posts === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  return (
    <>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: insets.bottom + 40 }}
        ListHeaderComponent={header ?? undefined}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void refresh();
            }}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Feather name="inbox" size={22} color={colors.faint} />
            <Text style={styles.emptyTitle}>{error ?? emptyTitle}</Text>
            {emptyCopy && !error ? <Text style={styles.emptyCopy}>{emptyCopy}</Text> : null}
          </View>
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            viewerId={user?.id ?? null}
            onLike={like}
            onComments={(p) => setCommentsFor(p.id)}
            onDeleted={(id) => setPosts((prev) => (prev ?? []).filter((p) => p.id !== id))}
            onSavedChange={(id, saved) => {
              if (removeOnUnsave && !saved) setPosts((prev) => (prev ?? []).filter((p) => p.id !== id));
            }}
            onBlocked={(uid) => setPosts((prev) => (prev ?? []).filter((p) => p.user.id !== uid))}
          />
        )}
      />
      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(user)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => {
          setCommentsFor(null);
          router.push("/auth");
        }}
        onCountChange={(id, count) =>
          setPosts((prev) => (prev ?? []).map((p) => (p.id === id ? { ...p, commentCount: count } : p)))
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { alignItems: "center", paddingVertical: 60, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: colors.ink, textAlign: "center" },
  emptyCopy: { fontSize: 13.5, color: colors.muted, textAlign: "center", lineHeight: 19 },
});
