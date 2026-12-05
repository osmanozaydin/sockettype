import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Alert, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { SocialPost } from "@/src/api/types";
import { timeAgo } from "@/src/lib/time";
import { colors, hexA, radius } from "@/src/theme";
import { Avatar } from "./Avatar";

type Props = {
  post: SocialPost;
  viewerId: string | null;
  onLike: (post: SocialPost) => void;
  onComments: (post: SocialPost) => void;
  onDeleted: (postId: string) => void;
  onTag?: (filter: { hashtag?: string; topic?: string; label: string }) => void;
};

export function PostCard({ post, viewerId, onLike, onComments, onDeleted, onTag }: Props) {
  const router = useRouter();
  const mine = viewerId === post.user.id;
  const openProfile = () =>
    router.push({
      pathname: "/(tabs)/social/u/[username]",
      params: { username: post.user.username },
    } as never);

  const remove = () =>
    Alert.alert("Gönderiyi sil", "Bu gönderi kalıcı olarak silinsin mi?", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: () => {
          api
            .deletePost(post.id)
            .then(() => onDeleted(post.id))
            .catch((e) =>
              Alert.alert("Silinemedi", e instanceof Error ? e.message : "Hata"),
            );
        },
      },
    ]);

  const imageUri = api.absoluteUrl(post.imageUrl);

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Pressable onPress={openProfile} hitSlop={4}>
          <Avatar name={post.user.name} src={post.user.avatarUrl} size={36} />
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={openProfile}>
          <Text style={styles.name} numberOfLines={1}>
            {post.user.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            @{post.user.username} · {timeAgo(post.createdAt)}
          </Text>
        </Pressable>
        {post.topics[0] ? (
          <Pressable
            onPress={() => onTag?.({ topic: post.topics[0].slug, label: post.topics[0].name })}
            style={styles.badge}
          >
            <Text style={styles.badgeText}>{post.topics[0].name}</Text>
          </Pressable>
        ) : null}
        {mine ? (
          <Pressable onPress={remove} hitSlop={8} style={styles.iconBtn}>
            <Feather name="trash-2" size={15} color={colors.faint} />
          </Pressable>
        ) : null}
      </View>

      {post.text ? <Text style={styles.text}>{post.text}</Text> : null}
      {imageUri ? <Image source={{ uri: imageUri }} style={styles.image} alt="" /> : null}

      <View style={styles.actions}>
        <Pressable
          onPress={() => onLike(post)}
          style={[styles.action, post.likedByMe && styles.actionOn]}
          hitSlop={4}
          accessibilityLabel="Beğen"
        >
          <Feather
            name="heart"
            size={15}
            color={post.likedByMe ? colors.social : colors.muted}
          />
          <Text style={[styles.count, post.likedByMe && { color: colors.social }]}>
            {post.likeCount}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onComments(post)}
          style={styles.action}
          hitSlop={4}
          accessibilityLabel="Yorumlar"
        >
          <Feather name="message-circle" size={15} color={colors.muted} />
          <Text style={styles.count}>{post.commentCount}</Text>
        </Pressable>
        <View style={styles.tags}>
          {post.hashtags.map((tag) => (
            <Pressable key={tag} onPress={() => onTag?.({ hashtag: tag, label: `#${tag}` })}>
              <Text style={styles.tag}>#{tag}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingTop: 14,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 14, fontWeight: "600", color: colors.ink, letterSpacing: -0.2 },
  meta: { marginTop: 1, fontSize: 12, color: colors.faint },
  badge: {
    paddingHorizontal: 8,
    height: 22,
    justifyContent: "center",
    borderRadius: 999,
    borderWidth: 1,
    borderColor: hexA(colors.social, 0.22),
    backgroundColor: hexA(colors.social, 0.1),
  },
  badgeText: { fontSize: 11.5, fontWeight: "500", color: colors.social },
  iconBtn: { padding: 4 },
  text: { marginTop: 10, fontSize: 15, lineHeight: 22, color: colors.ink },
  image: {
    marginTop: 10,
    width: "100%",
    aspectRatio: 4 / 3,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
  },
  actions: { marginTop: 8, flexDirection: "row", alignItems: "center", gap: 4 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
  },
  actionOn: { backgroundColor: colors.socialSoft },
  count: { fontSize: 13, fontWeight: "600", color: colors.muted },
  tags: { flex: 1, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 6 },
  tag: { fontSize: 12, fontWeight: "600", color: colors.social },
});
