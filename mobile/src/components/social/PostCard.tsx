import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Image, Platform, Pressable, Share, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { SocialPost } from "@/src/api/types";
import { timeAgo } from "@/src/lib/time";
import { colors, hexA, radius } from "@/src/theme";
import { confirmBlock, showOptions } from "@/src/lib/actions";
import { startReport } from "@/src/lib/report";
import { Avatar } from "./Avatar";
import { SharedRouteCard } from "./RouteShare";

type Props = {
  post: SocialPost;
  viewerId: string | null;
  onLike: (post: SocialPost) => void;
  onComments: (post: SocialPost) => void;
  onDeleted: (postId: string) => void;
  onTag?: (filter: {
    hashtag?: string;
    topic?: string;
    station?: number;
    brand?: string;
    club?: string;
    label: string;
  }) => void;
  /** Kayıt durumu değişti */
  onSavedChange?: (postId: string, saved: boolean) => void;
  /** Gönderi sahibi engellendi */
  onBlocked?: (userId: string) => void;
};

export function postShareUrl(postId: string) {
  return `${api.baseUrl}/sosyal/p/${postId}`;
}

/** Gönderi bağlantısını sistem paylaşım menüsüyle paylaşır. */
export async function sharePost(post: SocialPost) {
  const url = postShareUrl(post.id);
  const text = post.text ? `${post.text.slice(0, 120)}${post.text.length > 120 ? "…" : ""}\n` : "";
  await Share.share(
    Platform.OS === "ios"
      ? { url, message: `@${post.user.username} ST Sosyal'de: ${text}` }
      : { message: `@${post.user.username} ST Sosyal'de: ${text}${url}` },
  ).catch(() => undefined);
}

export function PostCard({
  post,
  viewerId,
  onLike,
  onComments,
  onDeleted,
  onTag,
  onSavedChange,
  onBlocked,
}: Props) {
  const router = useRouter();
  const mine = viewerId === post.user.id;
  const [saved, setSaved] = useState(Boolean(post.savedByMe));

  const toggleSave = () => {
    if (!viewerId) return router.push("/auth");
    const next = !saved;
    setSaved(next);
    api
      .toggleSave(post.id)
      .then((r) => {
        setSaved(r.saved);
        onSavedChange?.(post.id, r.saved);
      })
      .catch((e) => {
        setSaved(!next);
        Alert.alert("Kaydedilemedi", e instanceof Error ? e.message : "Hata");
      });
  };

  const openMenu = () => {
    const opts: Array<{ label: string; destructive?: boolean; onPress: () => void }> = [
      { label: "Paylaş", onPress: () => void sharePost(post) },
    ];
    if (mine) {
      opts.push({ label: "Gönderiyi sil", destructive: true, onPress: remove });
    } else {
      opts.push({
        label: "Şikayet et",
        onPress: () => {
          if (!viewerId) return router.push("/auth");
          startReport({
            targetType: "post",
            targetId: post.id,
            user: { id: post.user.id, username: post.user.username },
            onBlocked,
          });
        },
      });
      opts.push({
        label: `@${post.user.username} engelle`,
        destructive: true,
        onPress: () => {
          if (!viewerId) return router.push("/auth");
          confirmBlock(post.user, () => onBlocked?.(post.user.id));
        },
      });
    }
    showOptions("Gönderi", opts);
  };
  const openProfile = () =>
    router.push({
      pathname: "/user/[username]",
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
        {post.club ? (
          <Pressable
            onPress={() => onTag?.({ club: post.club!.key, label: `${post.club!.name} kulübü` })}
            style={[styles.badge, { backgroundColor: colors.accentSoft, maxWidth: 130 }]}
          >
            <Text style={[styles.badgeText, { color: colors.accent }]} numberOfLines={1}>
              {post.club.name}
            </Text>
          </Pressable>
        ) : null}
        {post.topics[0] ? (
          <Pressable
            onPress={() => onTag?.({ topic: post.topics[0].slug, label: post.topics[0].name })}
            style={styles.badge}
          >
            <Text style={styles.badgeText}>{post.topics[0].name}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={openMenu} hitSlop={8} style={styles.iconBtn} accessibilityLabel="Gönderi seçenekleri">
          <Feather name="more-horizontal" size={17} color={colors.faint} />
        </Pressable>
      </View>

      {post.text ? (
        <Pressable
          onPress={() => router.push({ pathname: "/post/[id]", params: { id: post.id } } as never)}
        >
          <Text style={styles.text}>{post.text}</Text>
        </Pressable>
      ) : null}
      {post.stations?.length || post.brands?.length ? (
        <View style={styles.chips}>
          {(post.stations ?? []).map((st) => (
            <Pressable
              key={st.id}
              onPress={() =>
                onTag
                  ? onTag({ station: st.id, label: st.name })
                  : router.push({ pathname: "/station-posts", params: { station: String(st.id), label: st.name } } as never)
              }
              onLongPress={() => router.push({ pathname: "/(tabs)/map", params: { station: String(st.id) } } as never)}
              style={styles.chip}
            >
              <Feather name="map-pin" size={11} color={colors.social} />
              <Text style={styles.chipText} numberOfLines={1}>
                {st.name}
              </Text>
            </Pressable>
          ))}
          {(post.brands ?? []).map((b) => (
            <Pressable
              key={b.id}
              onPress={() =>
                onTag
                  ? onTag({ brand: b.id, label: b.name })
                  : router.push({ pathname: "/station-posts", params: { brand: b.id, label: b.name } } as never)
              }
              style={styles.chip}
            >
              <Feather name="briefcase" size={11} color={colors.social} />
              <Text style={styles.chipText}>{b.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {post.route ? <SharedRouteCard postId={post.id} route={post.route} mine={viewerId === post.user.id} /> : null}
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
        <Pressable onPress={() => void sharePost(post)} style={styles.action} hitSlop={4} accessibilityLabel="Paylaş">
          <Feather name="send" size={15} color={colors.muted} />
        </Pressable>
        <Pressable
          onPress={toggleSave}
          style={[styles.action, saved && styles.actionOn]}
          hitSlop={4}
          accessibilityLabel={saved ? "Kaydedilenlerden çıkar" : "Kaydet"}
        >
          <Feather name="bookmark" size={15} color={saved ? colors.ink : colors.muted} />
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
  chips: { marginTop: 10, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    height: 26,
    paddingHorizontal: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  chipText: { fontSize: 12, fontWeight: "600", color: colors.ink, flexShrink: 1 },
});
