import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { SocialPost, SocialSearchUser } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, mono, radius } from "@/src/theme";
import { Avatar } from "./Avatar";
import { PostCard } from "./PostCard";

type Results = Awaited<ReturnType<typeof api.searchSocial>>;
type Kind = "all" | "users" | "posts";

/**
 * ST Sosyal arama sonuçları (ScrollView içinde çizilir). Kişiler, etiketler,
 * gönderiler; takip ve beğeni burada yerinde güncellenir.
 */
export function SearchResults({
  query,
  onComments,
  onTag,
}: {
  query: string;
  onComments: (post: SocialPost) => void;
  onTag: (f: { hashtag?: string; topic?: string; label: string }) => void;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [kind, setKind] = useState<Kind>("all");
  const [results, setResults] = useState<Results | null>(null);
  const [loadedFor, setLoadedFor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .searchSocial(q)
        .then((d) => {
          if (cancelled) return;
          setResults(d);
          setError(null);
          setLoadedFor(q);
        })
        .catch((e) => {
          if (cancelled) return;
          setError(e instanceof Error ? e.message : "Arama yapılamadı");
          setLoadedFor(q);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  const loading = loadedFor !== q;
  const users = results?.users ?? [];
  const posts = results?.posts ?? [];
  const tags = results?.hashtags ?? [];

  const openUser = (username: string) =>
    router.push({ pathname: "/user/[username]", params: { username } } as never);

  const toggleFollow = (u: SocialSearchUser) => {
    if (!user) return router.push("/auth");
    api
      .toggleFollow(u.id)
      .then((r) =>
        setResults((prev) =>
          prev
            ? {
                ...prev,
                users: prev.users.map((x) =>
                  x.id === u.id
                    ? {
                        ...x,
                        following: r.following,
                        requested: Boolean(r.requested),
                        followersCount: x.followersCount + (r.following === x.following ? 0 : r.following ? 1 : -1),
                      }
                    : x,
                ),
              }
            : prev,
        ),
      )
      .catch((e) => setError(e instanceof Error ? e.message : "Takip işlemi başarısız"));
  };

  const like = (post: SocialPost) => {
    if (!user) return router.push("/auth");
    api
      .toggleLike(post.id)
      .then((r) =>
        setResults((prev) =>
          prev
            ? {
                ...prev,
                posts: prev.posts.map((p) =>
                  p.id === post.id ? { ...p, likedByMe: r.liked, likeCount: r.likeCount } : p,
                ),
              }
            : prev,
        ),
      )
      .catch(() => undefined);
  };

  const tabs: Array<{ id: Kind; label: string }> = [
    { id: "all", label: "Tümü" },
    { id: "users", label: users.length ? `Kişiler · ${users.length}` : "Kişiler" },
    { id: "posts", label: posts.length ? `Gönderiler · ${posts.length}` : "Gönderiler" },
  ];

  if (!q) return null;

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.seg}>
        {tabs.map((t) => (
          <Pressable
            key={t.id}
            onPress={() => setKind(t.id)}
            style={[styles.segItem, kind === t.id && styles.segItemOn]}
          >
            <Text style={[styles.segText, kind === t.id && styles.segTextOn]} numberOfLines={1}>
              {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator color={colors.social} style={{ marginTop: 24 }} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !users.length && !posts.length && !tags.length ? (
        <View style={styles.empty}>
          <Feather name="search" size={20} color={colors.faint} />
          <Text style={styles.emptyTitle}>“{q}” için sonuç yok</Text>
          <Text style={styles.emptyCopy}>Kullanıcı adını @ ile, etiketi # ile aramayı dene.</Text>
        </View>
      ) : (
        <>
          {kind !== "posts" && users.length > 0 ? (
            <View style={styles.card}>
              {(kind === "all" ? users.slice(0, 5) : users).map((u, i) => (
                <Pressable
                  key={u.id}
                  onPress={() => openUser(u.username)}
                  style={({ pressed }) => [
                    styles.userRow,
                    i > 0 && styles.divider,
                    pressed && { backgroundColor: colors.surface3 },
                  ]}
                >
                  <Avatar name={u.name} src={u.avatarUrl} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {u.name}
                    </Text>
                    <Text style={styles.userMeta} numberOfLines={1}>
                      @{u.username} · {u.followersCount} takipçi
                    </Text>
                    {u.bio ? (
                      <Text style={styles.userBio} numberOfLines={1}>
                        {u.bio}
                      </Text>
                    ) : null}
                  </View>
                  {u.isMe ? (
                    <Text style={styles.me}>Sen</Text>
                  ) : (
                    <Pressable
                      onPress={() => toggleFollow(u)}
                      style={u.following || u.requested ? styles.ghostBtn : styles.followBtn}
                      hitSlop={6}
                    >
                      <Text style={u.following || u.requested ? styles.ghostText : styles.followText}>
                        {u.following ? "Takiptesin" : u.requested ? "İstek gönderildi" : "Takip et"}
                      </Text>
                    </Pressable>
                  )}
                </Pressable>
              ))}
              {kind === "all" && users.length > 5 ? (
                <Pressable onPress={() => setKind("users")} style={[styles.more, styles.divider]}>
                  <Text style={styles.moreText}>Tüm kişileri gör ({users.length})</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {kind === "all" && tags.length > 0 ? (
            <View style={styles.tags}>
              {tags.map((h) => (
                <Pressable
                  key={h.tag}
                  style={styles.chip}
                  onPress={() => onTag({ hashtag: h.tag, label: `#${h.tag}` })}
                >
                  <Text style={styles.chipText}>
                    <Text style={{ color: colors.social }}>#</Text>
                    {h.tag}
                  </Text>
                  <Text style={styles.chipCount}>{h.count}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          {kind !== "users" ? (
            posts.length ? (
              <View style={{ gap: 12 }}>
                {kind === "all" ? <Text style={[eyebrow, { marginLeft: 4 }]}>Gönderiler</Text> : null}
                {posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    viewerId={user?.id ?? null}
                    onLike={like}
                    onComments={onComments}
                    onDeleted={(id) =>
                      setResults((prev) =>
                        prev ? { ...prev, posts: prev.posts.filter((x) => x.id !== id) } : prev,
                      )
                    }
                    onTag={onTag}
                  />
                ))}
              </View>
            ) : kind === "posts" ? (
              <Text style={styles.none}>Bu aramada gönderi yok.</Text>
            ) : null
          ) : users.length === 0 ? (
            <Text style={styles.none}>Bu aramada kişi yok.</Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: {
    flexDirection: "row",
    padding: 3,
    borderRadius: radius.md,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segItem: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: radius.sm },
  segItemOn: { backgroundColor: colors.surface },
  segText: { fontSize: 13, fontWeight: "500", color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: "600" },
  error: { color: colors.danger, fontWeight: "600" },
  empty: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 32,
    paddingHorizontal: 20,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  emptyTitle: { marginTop: 4, fontSize: 15, fontWeight: "600", color: colors.ink },
  emptyCopy: { fontSize: 13, color: colors.muted, textAlign: "center" },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  userRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  userName: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  userMeta: { marginTop: 1, fontSize: 12.5, color: colors.muted },
  userBio: { marginTop: 2, fontSize: 12.5, color: colors.faint },
  me: { fontSize: 12, color: colors.faint, fontWeight: "600" },
  followBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 1,
    backgroundColor: colors.social,
    justifyContent: "center",
  },
  followText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  ghostBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 1,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    justifyContent: "center",
  },
  ghostText: { color: colors.ink, fontWeight: "500", fontSize: 13 },
  more: { paddingVertical: 12, alignItems: "center" },
  moreText: { color: colors.social, fontWeight: "600", fontSize: 13.5 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  chipText: { fontSize: 13, fontWeight: "500", color: colors.ink },
  chipCount: { fontSize: 11.5, color: colors.faint, fontFamily: mono },
  none: { color: colors.muted, textAlign: "center", paddingVertical: 20 },
});
