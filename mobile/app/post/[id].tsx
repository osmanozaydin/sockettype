import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialPost } from "@/src/api/types";
import { CommentsSheet } from "@/src/components/social/CommentsSheet";
import { PostCard } from "@/src/components/social/PostCard";
import { useAuth } from "@/src/context/AuthContext";
import { colors, radius } from "@/src/theme";

export default function PostScreen() {
  const { id, comments } = useLocalSearchParams<{ id: string; comments?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [post, setPost] = useState<SocialPost | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(comments === "1");

  useEffect(() => {
    let cancelled = false;
    api
      .getPost(String(id))
      .then((d) => !cancelled && setPost(d.post))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Gönderi bulunamadı"));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>{error}</Text>
        <Text style={styles.copy}>Gönderi silinmiş ya da erişimin olmayabilir.</Text>
      </View>
    );
  }
  if (!post) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: insets.bottom + 40 }}>
        <PostCard
          post={post}
          viewerId={user?.id ?? null}
          onLike={(p) => {
            if (!user) return router.push("/auth");
            api
              .toggleLike(p.id)
              .then((r) => setPost((x) => (x ? { ...x, likedByMe: r.liked, likeCount: r.likeCount } : x)))
              .catch(() => undefined);
          }}
          onComments={() => setCommentsOpen(true)}
          onDeleted={() => router.back()}
          onBlocked={() => router.back()}
        />
        <Pressable style={styles.btn} onPress={() => setCommentsOpen(true)}>
          <Text style={styles.btnText}>{post.commentCount ? `${post.commentCount} yorumu gör` : "Yorum yaz"}</Text>
        </Pressable>
      </ScrollView>
      <CommentsSheet
        postId={commentsOpen ? post.id : null}
        canComment={Boolean(user)}
        onClose={() => setCommentsOpen(false)}
        onRequireAuth={() => {
          setCommentsOpen(false);
          router.push("/auth");
        }}
        onCountChange={(_, count) => setPost((x) => (x ? { ...x, commentCount: count } : x))}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 8 },
  title: { fontSize: 16, fontWeight: "600", color: colors.ink, textAlign: "center" },
  copy: { fontSize: 14, color: colors.muted, textAlign: "center" },
  btn: {
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  btnText: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
});
