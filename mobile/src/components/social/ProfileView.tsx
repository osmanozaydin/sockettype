import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { SocialPost, SocialProfile } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";
import { ProfileForm } from "@/src/components/account/ProfileForm";
import { confirmBlock, showOptions } from "@/src/lib/actions";
import { startReport } from "@/src/lib/report";
import { Avatar } from "./Avatar";
import { CommentsSheet } from "./CommentsSheet";
import { PostCard } from "./PostCard";

/** Bir kullanıcının ST Sosyal profili. username verilmezse oturumdaki kullanıcı. */
export function ProfileView({ username, showBack }: { username?: string; showBack?: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const key = username ?? user?.username ?? user?.id ?? null;
  const [profile, setProfile] = useState<SocialProfile | null>(null);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = useCallback(async () => {
    if (!key) return;
    try {
      const d = await api.getSocialProfile(key);
      setProfile(d.profile);
      setPosts(d.posts);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Profil yüklenemedi");
    } finally {
      setRefreshing(false);
    }
  }, [key]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!key) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <View style={styles.lockTile}>
          <Feather name="user" size={20} color={colors.social} />
        </View>
        <Text style={styles.lockTitle}>Profilin için giriş yap</Text>
        <Text style={styles.lockCopy}>
          Gönderilerini, takipçilerini ve profilini görmek için giriş yap.
        </Text>
        <Pressable style={styles.primary} onPress={() => router.push("/auth")}>
          <Text style={styles.primaryText}>Giriş yap</Text>
        </Pressable>
      </View>
    );
  }

  const toggleFollow = () => {
    if (!profile) return;
    if (!user) {
      router.push("/auth");
      return;
    }
    if (profile.following && profile.isPrivate) {
      Alert.alert(
        "Takipten çık",
        "Bu hesap gizli. Takipten çıkarsan gönderilerini görmek için yeniden istek göndermen gerekir.",
        [
          { text: "Vazgeç", style: "cancel" },
          { text: "Takipten çık", style: "destructive", onPress: () => doToggleFollow() },
        ],
      );
      return;
    }
    doToggleFollow();
  };

  const doToggleFollow = () => {
    if (!profile) return;
    setFollowBusy(true);
    api
      .toggleFollow(profile.id)
      .then((r) =>
        setProfile((p) =>
          p
            ? {
                ...p,
                following: r.following,
                requested: Boolean(r.requested),
                followersCount: p.followersCount + (r.following === p.following ? 0 : r.following ? 1 : -1),
                ...(p.isPrivate && !r.following ? { locked: true } : {}),
              }
            : p,
        ),
      )
      .catch((e) => setError(e instanceof Error ? e.message : "Takip işlemi başarısız"))
      .finally(() => setFollowBusy(false));
  };

  const like = (post: SocialPost) => {
    if (!user) {
      router.push("/auth");
      return;
    }
    void api
      .toggleLike(post.id)
      .then((r) =>
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id ? { ...p, likedByMe: r.liked, likeCount: r.likeCount } : p,
          ),
        ),
      )
      .catch(() => undefined);
  };

  const openMenu = () => {
    if (!profile) return;
    if (!user) {
      router.push("/auth");
      return;
    }
    const opts: Array<{ label: string; destructive?: boolean; onPress: () => void }> = [
      {
        label: "Şikayet et",
        onPress: () =>
          startReport({
            targetType: "user",
            targetId: profile.id,
            user: { id: profile.id, username: profile.username },
            onBlocked: () => void load(),
          }),
      },
    ];
    if (profile.blockedByMe) {
      opts.push({ label: "Engeli kaldır", onPress: unblock });
    } else {
      opts.push({
        label: `@${profile.username} engelle`,
        destructive: true,
        onPress: () => confirmBlock(profile, () => void load()),
      });
    }
    showOptions(`@${profile.username}`, opts);
  };

  const unblock = () => {
    if (!profile) return;
    api
      .setBlocked(profile.id, false)
      .then(() => load())
      .catch((e) => setError(e instanceof Error ? e.message : "Engel kaldırılamadı"));
  };

  const openFollows = (type: "followers" | "following") => {
    if (!profile) return;
    router.push({ pathname: "/follows", params: { username: profile.username, type } } as never);
  };

  const header = (
    <View>
      {showBack ? (
        <Pressable onPress={() => router.back()} style={styles.back} hitSlop={8}>
          <Feather name="chevron-left" size={18} color={colors.ink} />
          <Text style={styles.backText}>Geri</Text>
        </Pressable>
      ) : (
        <Text style={[eyebrow, { marginBottom: 10 }]}>ST Sosyal · Profil</Text>
      )}

      {error && !profile ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={() => void load()}>
            <Text style={styles.retry}>Tekrar dene</Text>
          </Pressable>
        </View>
      ) : null}

      {!profile && !error ? (
        <ActivityIndicator color={colors.social} style={{ marginTop: 40 }} />
      ) : null}

      {profile ? (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Avatar name={profile.name} src={profile.avatarUrl} size={68} />
            {profile.isMe ? (
              <Pressable style={styles.ghost} onPress={() => setEditOpen(true)}>
                <Feather name="edit-2" size={14} color={colors.ink} />
                <Text style={styles.ghostText}>Düzenle</Text>
              </Pressable>
            ) : profile.blockedByMe ? (
              <Pressable style={styles.ghost} onPress={unblock}>
                <Feather name="slash" size={14} color={colors.ink} />
                <Text style={styles.ghostText}>Engeli kaldır</Text>
              </Pressable>
            ) : (
              <View style={styles.topActions}>
              <Pressable
                style={styles.ghostIcon}
                onPress={() =>
                  user
                    ? router.push({ pathname: "/messages", params: { to: profile.id } } as never)
                    : router.push("/auth")
                }
                accessibilityLabel="Mesaj gönder"
              >
                <Feather name="send" size={14} color={colors.ink} />
              </Pressable>
              <Pressable
                disabled={followBusy}
                style={profile.following || profile.requested ? styles.ghost : styles.follow}
                onPress={toggleFollow}
                accessibilityHint={profile.requested ? "İsteği geri çeker" : undefined}
              >
                <Feather
                  name={profile.following ? "user-check" : profile.requested ? "clock" : "user-plus"}
                  size={14}
                  color={profile.following || profile.requested ? colors.ink : "#fff"}
                />
                <Text style={profile.following || profile.requested ? styles.ghostText : styles.followText}>
                  {profile.following ? "Takiptesin" : profile.requested ? "İstek gönderildi" : "Takip et"}
                </Text>
              </Pressable>
              <Pressable
                style={styles.ghostIcon}
                onPress={openMenu}
                accessibilityLabel="Profil seçenekleri"
              >
                <Feather name="more-horizontal" size={15} color={colors.ink} />
              </Pressable>
              </View>
            )}
          </View>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { marginTop: 0 }]}>{profile.name}</Text>
            {profile.isPrivate ? (
              <Feather name="lock" size={15} color={colors.muted} accessibilityLabel="Gizli hesap" />
            ) : null}
          </View>
          <Text style={styles.handle}>@{profile.username}</Text>
          {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}
          <Text style={[eyebrow, { marginTop: 10 }]}>
            Katılım ·{" "}
            {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
              month: "long",
              year: "numeric",
            })}
          </Text>
          <View style={styles.stats}>
            {(
              [
                ["Gönderi", profile.postsCount, null],
                ["Takipçi", profile.followersCount, "followers"],
                ["Takip", profile.followingCount, "following"],
              ] as const
            ).map(([label, value, type], i) => (
              <Pressable
                key={label}
                disabled={!type || profile.locked}
                onPress={() => type && openFollows(type)}
                style={[styles.stat, i > 0 && styles.statDivider]}
              >
                <Text style={styles.statValue}>{value}</Text>
                <Text style={eyebrow}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {profile.isMe ? (
            <View style={styles.links}>
              {(
                [
                  ["bookmark", "Kaydedilenler", "Sakladığın gönderiler", "/saved", colors.social, colors.socialSoft],
                  ["send", "Mesajlar", "Sohbet ve aramalar", "/messages", colors.accent, colors.accentSoft],
                ] as const
              ).map(([icon, title, sub, href, tone, soft]) => (
                <Pressable
                  key={href}
                  accessibilityRole="button"
                  accessibilityLabel={title}
                  onPress={() => router.push(href as never)}
                  style={({ pressed }) => [styles.linkTile, pressed && styles.linkPressed]}
                >
                  <View style={[styles.linkIcon, { backgroundColor: soft }]}>
                    <Feather name={icon} size={16} color={tone} />
                  </View>
                  <View style={styles.linkBody}>
                    <Text style={styles.linkTitle} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={styles.linkSub} numberOfLines={1}>
                      {sub}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={16} color={colors.faint} />
                </Pressable>
              ))}
            </View>
          ) : null}
          {profile.blockedByMe ? (
            <Text style={styles.blockedNote}>
              Bu kullanıcıyı engelledin. Gönderilerini görmez, seninle etkileşemez.
            </Text>
          ) : null}
          {profile.locked && !profile.blockedByMe ? (
            <View style={styles.locked}>
              <View style={styles.lockedIcon}>
                <Feather name="lock" size={20} color={colors.ink} />
              </View>
              <Text style={styles.lockedTitle}>Bu hesap gizli</Text>
              <Text style={styles.lockedText}>
                {profile.requested
                  ? "Takip isteğin onay bekliyor. Onaylanınca gönderilerini görebilirsin."
                  : "Gönderilerini görmek için takip isteği gönder."}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {error && profile ? <Text style={styles.inlineError}>{error}</Text> : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={profile ? posts : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: showBack ? insets.bottom + 24 : glassTabClearance(insets) + 24,
          paddingHorizontal: 16,
          gap: 12,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.social}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
        ListEmptyComponent={
          profile && !profile.locked ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>
                {profile.isMe ? "Henüz paylaşım yapmadın." : "Henüz gönderi yok."}
              </Text>
              {profile.isMe ? (
                <Pressable
                  style={[styles.primary, { marginTop: 14 }]}
                  onPress={() => router.navigate("/(tabs)/social/create" as never)}
                >
                  <Text style={styles.primaryText}>İlk gönderini paylaş</Text>
                </Pressable>
              ) : null}
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            viewerId={user?.id ?? null}
            onLike={like}
            onComments={(p) => setCommentsFor(p.id)}
            onDeleted={(id) => {
              setPosts((prev) => prev.filter((p) => p.id !== id));
              setProfile((p) => (p ? { ...p, postsCount: Math.max(0, p.postsCount - 1) } : p));
            }}
            onTag={(f) =>
              router.navigate({
                pathname: "/(tabs)/social",
                params: { ...f, station: f.station != null ? String(f.station) : undefined },
              } as never)
            }
            onBlocked={() => void load()}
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
          setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, commentCount: count } : p)))
        }
      />

      {profile?.isMe ? (
        <Modal
          visible={editOpen}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setEditOpen(false)}
        >
          {editOpen ? (
            <View style={{ flex: 1, backgroundColor: colors.bg }}>
              <View style={styles.sheetHead}>
                <Pressable onPress={() => setEditOpen(false)} hitSlop={8}>
                  <Text style={styles.sheetCancel}>Kapat</Text>
                </Pressable>
                <Text style={styles.sheetTitle}>Profili düzenle</Text>
                <View style={{ width: 44 }} />
              </View>
              <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 32 }}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets
              >
                <ProfileForm
                  onSaved={(next) => {
                    setEditOpen(false);
                    if (username && next.username && next.username !== username) {
                      router.setParams({ username: next.username } as never);
                    } else {
                      void load();
                    }
                  }}
                />
              </ScrollView>
            </View>
          ) : null}
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  ghostIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm + 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  links: {
    marginHorizontal: -16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.surface2,
  },
  linkTile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    ...shadow.sm,
  },
  linkPressed: { backgroundColor: colors.surface3, transform: [{ scale: 0.98 }] },
  linkIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  linkBody: { flex: 1, minWidth: 0 },
  linkTitle: { fontSize: 14.5, fontWeight: "600", letterSpacing: -0.2, color: colors.ink },
  linkSub: { marginTop: 1, fontSize: 11.5, color: colors.faint },
  blockedNote: { marginTop: 12, fontSize: 13, color: colors.muted },
  nameRow: { marginTop: 12, flexDirection: "row", alignItems: "center", gap: 6 },
  locked: {
    marginTop: 14,
    alignItems: "center",
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  lockedIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  lockedTitle: { marginTop: 10, fontSize: 15, fontWeight: "700", color: colors.ink },
  lockedText: { marginTop: 4, fontSize: 13, color: colors.muted, textAlign: "center" },
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  back: { flexDirection: "row", alignItems: "center", gap: 2, marginBottom: 10, alignSelf: "flex-start" },
  backText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingTop: 16,
    paddingHorizontal: 16,
    overflow: "hidden",
    ...shadow.sm,
  },
  cardTop: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  name: { marginTop: 12, fontSize: 22, fontWeight: "700", letterSpacing: -0.6, color: colors.ink },
  handle: { marginTop: 2, fontSize: 14, color: colors.muted },
  bio: { marginTop: 10, fontSize: 14.5, lineHeight: 21, color: colors.ink2 },
  stats: {
    marginTop: 14,
    marginHorizontal: -16,
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  stat: { flex: 1, alignItems: "center", paddingVertical: 12, gap: 2 },
  statDivider: { borderLeftWidth: 1, borderLeftColor: colors.line },
  statValue: { fontSize: 18, fontWeight: "600", color: colors.ink, letterSpacing: -0.4 },
  ghost: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 1,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  ghostText: { fontSize: 13.5, fontWeight: "500", color: colors.ink },
  follow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: radius.sm + 1,
    backgroundColor: colors.social,
  },
  followText: { fontSize: 13.5, fontWeight: "600", color: "#fff" },
  errorBox: {
    flexDirection: "row",
    padding: 12,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 13 },
  retry: { color: colors.danger, fontWeight: "600", fontSize: 13 },
  inlineError: { color: colors.danger, fontWeight: "600" },
  empty: {
    alignItems: "center",
    paddingVertical: 32,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  emptyText: { color: colors.muted, fontSize: 14 },
  primary: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.social,
  },
  primaryText: { color: "#fff", fontWeight: "600" },
  lockTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.socialSoft,
  },
  lockTitle: { marginTop: 14, fontSize: 18, fontWeight: "600", color: colors.ink },
  lockCopy: { marginTop: 6, marginBottom: 16, textAlign: "center", color: colors.muted, lineHeight: 20 },
  sheetHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
  },
  sheetCancel: { fontSize: 15, color: colors.muted },
  sheetTitle: { fontSize: 16, fontWeight: "600", color: colors.ink },
});
