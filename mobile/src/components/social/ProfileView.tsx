import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api, setToken } from "@/src/api/client";
import type { SocialPost, SocialProfile } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, mono, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";
import { Avatar } from "./Avatar";
import { CommentsSheet } from "./CommentsSheet";
import { PostCard } from "./PostCard";

/** Bir kullanıcının ST Sosyal profili. username verilmezse oturumdaki kullanıcı. */
export function ProfileView({ username, showBack }: { username?: string; showBack?: boolean }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, setUserLocal } = useAuth();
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
    setFollowBusy(true);
    api
      .toggleFollow(profile.id)
      .then((r) =>
        setProfile((p) =>
          p
            ? {
                ...p,
                following: r.following,
                followersCount: p.followersCount + (r.following ? 1 : -1),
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
            ) : (
              <Pressable
                disabled={followBusy}
                style={profile.following ? styles.ghost : styles.follow}
                onPress={toggleFollow}
              >
                <Feather
                  name={profile.following ? "user-check" : "user-plus"}
                  size={14}
                  color={profile.following ? colors.ink : "#fff"}
                />
                <Text style={profile.following ? styles.ghostText : styles.followText}>
                  {profile.following ? "Takiptesin" : "Takip et"}
                </Text>
              </Pressable>
            )}
          </View>
          <Text style={styles.name}>{profile.name}</Text>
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
                ["Gönderi", profile.postsCount],
                ["Takipçi", profile.followersCount],
                ["Takip", profile.followingCount],
              ] as const
            ).map(([label, value], i) => (
              <View key={label} style={[styles.stat, i > 0 && styles.statDivider]}>
                <Text style={styles.statValue}>{value}</Text>
                <Text style={eyebrow}>{label}</Text>
              </View>
            ))}
          </View>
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
          profile ? (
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
              router.navigate({ pathname: "/(tabs)/social", params: f } as never)
            }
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
            <EditProfile
              profile={profile}
              onClose={() => setEditOpen(false)}
              onSaved={async (next, token) => {
                if (token) await setToken(token);
                setUserLocal(next);
                setEditOpen(false);
                if (username && next.username && next.username !== username) {
                  router.setParams({ username: next.username } as never);
                } else {
                  void load();
                }
              }}
            />
          ) : null}
        </Modal>
      ) : null}
    </View>
  );
}

type SavedUser = Awaited<ReturnType<typeof api.updateProfile>>["user"];

function EditProfile({
  profile,
  onClose,
  onSaved,
}: {
  profile: SocialProfile;
  onClose: () => void;
  onSaved: (user: SavedUser, token?: string) => void | Promise<void>;
}) {
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [busy, setBusy] = useState<"save" | "avatar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pickAvatar() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Galeri izni gerekli");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      base64: true,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (picked.canceled || !picked.assets[0]?.base64) return;
    const asset = picked.assets[0];
    setBusy("avatar");
    setError(null);
    try {
      const { url } = await api.uploadImage(
        `data:${asset.mimeType ?? "image/jpeg"};base64,${asset.base64}`,
        "avatars",
      );
      setAvatarUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yükleme başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setBusy("save");
    setError(null);
    try {
      const d = await api.updateProfile({
        name: name.trim(),
        username: username.trim(),
        bio: bio.trim(),
        avatarUrl,
      });
      await onSaved(d.user, d.token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.sheetHead}>
        <Pressable onPress={onClose} hitSlop={8}>
          <Text style={styles.sheetCancel}>Vazgeç</Text>
        </Pressable>
        <Text style={styles.sheetTitle}>Profili düzenle</Text>
        <Pressable onPress={() => void save()} disabled={busy !== null} hitSlop={8}>
          {busy === "save" ? (
            <ActivityIndicator color={colors.social} />
          ) : (
            <Text style={styles.sheetSave}>Kaydet</Text>
          )}
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", gap: 10 }}>
          <Avatar name={name || profile.name} src={avatarUrl} size={84} />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable style={styles.ghost} onPress={() => void pickAvatar()} disabled={busy !== null}>
              {busy === "avatar" ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <Feather name="camera" size={14} color={colors.ink} />
              )}
              <Text style={styles.ghostText}>Fotoğraf seç</Text>
            </Pressable>
            {avatarUrl ? (
              <Pressable style={styles.ghost} onPress={() => setAvatarUrl(null)}>
                <Text style={styles.ghostText}>Kaldır</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        <Field label="Ad soyad">
          <TextInput value={name} onChangeText={setName} maxLength={80} style={styles.field} />
        </Field>
        <Field label="Kullanıcı adı" hint="3-24 karakter; harf, rakam ve _">
          <TextInput
            value={username}
            onChangeText={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={24}
            style={[styles.field, { fontFamily: mono }]}
          />
        </Field>
        <Field label="Biyografi" hint={`${bio.length}/160`}>
          <TextInput
            value={bio}
            onChangeText={setBio}
            maxLength={160}
            multiline
            placeholder="Hangi aracı kullanıyorsun, nerelere gidiyorsun?"
            placeholderTextColor={colors.faint}
            style={[styles.field, { minHeight: 90, paddingTop: 10, textAlignVertical: "top" }]}
          />
        </Field>
        {error ? <Text style={styles.inlineError}>{error}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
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
  sheetSave: { fontSize: 15, fontWeight: "600", color: colors.social },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  fieldHint: { fontSize: 12, color: colors.faint },
  field: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 15,
  },
});
