import { Feather } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { Club, SocialPost, SocialStoryGroup } from "@/src/api/types";
import { ClubBar, ClubIntro, ClubsModal } from "@/src/components/social/Clubs";
import { useAuth } from "@/src/context/AuthContext";
import { Avatar } from "@/src/components/social/Avatar";
import { CommentsSheet } from "@/src/components/social/CommentsSheet";
import { PostCard } from "@/src/components/social/PostCard";
import { StoryViewer } from "@/src/components/social/StoryViewer";
import { colors, eyebrow, hexA, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Params = { hashtag?: string; topic?: string; station?: string; brand?: string; club?: string; label?: string };

export default function SocialFeedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<Params>();
  const { user } = useAuth();
  const [scope, setScope] = useState<"feed" | "following" | "clubs" | "routes">("feed");
  const [activeClub, setActiveClub] = useState<string | null>(null);
  const [clubs, setClubs] = useState<{ joined: Club[]; suggested: Club[] } | null>(null);
  const [clubsOpen, setClubsOpen] = useState(false);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [stories, setStories] = useState<SocialStoryGroup[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewer, setViewer] = useState<number | null>(null);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);

  const hashtag = typeof params.hashtag === "string" ? params.hashtag : undefined;
  const topic = typeof params.topic === "string" ? params.topic : undefined;
  const stationId =
    typeof params.station === "string" && /^\d+$/.test(params.station)
      ? Number(params.station)
      : undefined;
  const brand = typeof params.brand === "string" && params.brand ? params.brand : undefined;
  const clubParam = typeof params.club === "string" && params.club ? params.club : undefined;
  const filterLabel =
    (typeof params.label === "string" && params.label) ||
    (hashtag ? `#${hashtag}` : topic) ||
    null;
  const [unread, setUnread] = useState(0);

  const clubScope = scope === "clubs" ? (activeClub ?? "*") : "";
  const load = useCallback(async () => {
    const key = `${hashtag ?? ""}|${topic ?? ""}|${stationId ?? ""}|${brand ?? ""}|${clubParam ?? ""}|${scope}|${clubScope}|${user?.id ?? ""}`;
    if (user) {
      api
        .unreadNotifications()
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
      api
        .getClubs()
        .then((d) => setClubs({ joined: d.joined, suggested: d.suggested }))
        .catch(() => undefined);
    }
    try {
      const [feed, storyData] = await Promise.all([
        api.getSocialPosts(
          hashtag || topic || stationId || brand || clubParam
            ? { hashtag, topic, station: stationId, brand, club: clubParam }
            : scope === "clubs"
              ? activeClub
                ? { club: activeClub }
                : { mode: "clubs" }
              : { mode: user || scope === "routes" ? scope : "feed" },
        ),
        api.getStories(),
      ]);
      setPosts(feed.posts);
      setStories(storyData.groups);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Akış yüklenemedi");
    } finally {
      setLoadedKey(key);
      setRefreshing(false);
    }
  }, [hashtag, topic, stationId, brand, clubParam, scope, activeClub, clubScope, user]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Filtre / kapsam değişince eski liste yerine yükleme göstergesi
  const queryKey = `${hashtag ?? ""}|${topic ?? ""}|${stationId ?? ""}|${brand ?? ""}|${clubParam ?? ""}|${scope}|${clubScope}|${user?.id ?? ""}`;
  const showClubIntro = !filterLabel && scope === "clubs" && (!user || Boolean(clubs && !clubs.joined.length));
  const stale = loadedKey !== queryKey;

  const requireAuth = () => router.push("/auth");

  const like = (post: SocialPost) => {
    if (!user) return requireAuth();
    void api
      .toggleLike(post.id)
      .then((r) =>
        setPosts((prev) =>
          prev.map((p) =>
            p.id === post.id ? { ...p, likedByMe: r.liked, likeCount: r.likeCount } : p,
          ),
        ),
      )
      .catch((e) => setError(e instanceof Error ? e.message : "Beğenilemedi"));
  };

  const applyFilter = (f: {
    hashtag?: string;
    topic?: string;
    station?: number;
    brand?: string;
    club?: string;
    label: string;
  }) =>
    router.setParams({
      hashtag: f.hashtag,
      topic: f.topic,
      station: f.station != null ? String(f.station) : undefined,
      brand: f.brand,
      club: f.club,
      label: f.label,
    } as never);

  const clearFilter = () =>
    router.setParams({
      hashtag: undefined,
      topic: undefined,
      station: undefined,
      brand: undefined,
      club: undefined,
      label: undefined,
    } as never);

  const header = (
    <View>
      <View style={styles.header}>
        <View>
          <Text style={eyebrow}>Topluluk</Text>
          <Text style={styles.title}>
            ST <Text style={{ color: colors.social }}>Sosyal</Text>
          </Text>
        </View>
        {user ? (
          <View style={styles.headActions}>
            <Pressable
              style={styles.headIcon}
              onPress={() => router.push("/messages" as never)}
              accessibilityLabel="Mesajlar"
              hitSlop={4}
            >
              <Feather name="send" size={18} color={colors.ink} />
            </Pressable>
            <Pressable
              style={styles.headIcon}
              onPress={() => {
                setUnread(0);
                router.push("/notifications" as never);
              }}
              accessibilityLabel="Bildirimler"
              hitSlop={4}
            >
              <Feather name="bell" size={18} color={colors.ink} />
              {unread > 0 ? (
                <View style={styles.badgeDot}>
                  <Text style={styles.badgeText}>{unread > 99 ? "99+" : unread}</Text>
                </View>
              ) : null}
            </Pressable>
            <Pressable onPress={() => router.navigate("/(tabs)/social/profile" as never)}>
              <Avatar name={user.name} src={user.avatarUrl} size={36} />
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.loginBtn} onPress={requireAuth}>
            <Text style={styles.loginText}>Giriş yap</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.stories}
      >
        <Pressable
          style={styles.storyItem}
          onPress={() =>
            user ? router.push("/story/new") : requireAuth()
          }
        >
          <View style={styles.addStory}>
            {user ? <Avatar name={user.name} src={user.avatarUrl} size={50} /> : null}
            <View style={styles.addBadge}>
              <Feather name="plus" size={12} color="#fff" />
            </View>
          </View>
          <Text style={[styles.storyName, { color: colors.muted }]}>Hikayen</Text>
        </Pressable>
        {stories.map((group, i) => (
          <Pressable key={group.user.id} style={styles.storyItem} onPress={() => setViewer(i)}>
            <View style={styles.storyRing}>
              <Image
                source={{
                  uri:
                    api.absoluteUrl(
                      group.user.avatarUrl ||
                        (group.stories[0]?.mediaType === "video" ? null : group.stories[0]?.imageUrl),
                    ) ?? undefined,
                }}
                style={styles.storyImg}
              />
            </View>
            <Text numberOfLines={1} style={styles.storyName}>
              {group.user.username}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {filterLabel ? (
        <View style={styles.filterRow}>
          <Pressable style={styles.filterChip} onPress={clearFilter}>
            <Text style={styles.filterText}>{filterLabel}</Text>
            <Feather name="x" size={13} color={colors.social} />
          </Pressable>
        </View>
      ) : (
        <View style={styles.seg}>
          {(
            [
              ["feed", "Herkes"],
              ...(user ? ([["following", "Takip"]] as const) : []),
              ["clubs", "Kulüpler"],
              ["routes", "Rotalar"],
            ] as const
          ).map(([id, label]) => (
            <Pressable
              key={id}
              onPress={() => setScope(id)}
              style={[styles.segItem, scope === id && styles.segItemOn]}
            >
              <Text style={[styles.segText, scope === id && styles.segTextOn]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {!filterLabel && scope === "clubs" && user && clubs?.joined.length ? (
        <ClubBar
          joined={clubs.joined}
          active={activeClub}
          onSelect={setActiveClub}
          onManage={() => setClubsOpen(true)}
        />
      ) : null}

      {showClubIntro ? (
        <View style={{ marginBottom: 12 }}>
          <ClubIntro
            loggedIn={Boolean(user)}
            suggested={clubs?.suggested ?? []}
            onBrowse={() => (user ? setClubsOpen(true) : requireAuth())}
            onJoin={(c) => {
              void api
                .setClubMembership(c.key, true)
                .then(() => {
                  setClubs((prev) =>
                    prev
                      ? { joined: [...prev.joined, { ...c, joined: true }], suggested: prev.suggested.filter((x) => x.key !== c.key) }
                      : prev,
                  );
                  setActiveClub(c.key);
                })
                .catch((e) => setError(e instanceof Error ? e.message : "Katılınamadı"));
            }}
          />
        </View>
      ) : null}

      {error ? (
        <Pressable style={styles.errorBox} onPress={() => void load()}>
          <Feather name="alert-circle" size={15} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.retry}>Tekrar dene</Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View style={styles.root}>
      <FlatList
        data={stale || showClubIntro ? [] : posts}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={header}
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets) + 20,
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
          showClubIntro ? undefined : stale ? (
            <ActivityIndicator color={colors.social} style={{ marginTop: 40 }} />
          ) : error ? undefined : (
            <View style={styles.empty}>
              <View style={styles.emptyTile}>
                <Feather name="users" size={18} color={colors.social} />
              </View>
              <Text style={styles.emptyTitle}>
                {filterLabel
                  ? "Bu filtrede gönderi yok"
                  : scope === "following"
                    ? "Takip ettiklerinden gönderi yok"
                    : scope === "routes"
                      ? "Henüz paylaşılan rota yok"
                    : scope === "clubs"
                      ? "Kulüplerinde henüz gönderi yok"
                    : "Akış şimdilik sessiz"}
              </Text>
              <Text style={styles.emptyCopy}>
                {scope === "following" && !filterLabel
                  ? "Keşfet’ten sürücüleri bulup takip edebilirsin."
                  : "İlk paylaşımı sen yap."}
              </Text>
              <Pressable
                style={styles.emptyBtn}
                onPress={() =>
                  user
                    ? router.navigate({
                        pathname: "/(tabs)/social/create",
                        params: scope === "clubs" && activeClub ? { club: activeClub } : {},
                      } as never)
                    : requireAuth()
                }
              >
                <Feather name="plus" size={15} color="#fff" />
                <Text style={styles.emptyBtnText}>Paylaş</Text>
              </Pressable>
            </View>
          )
        }
        renderItem={({ item }) => (
          <PostCard
            post={item}
            viewerId={user?.id ?? null}
            onLike={like}
            onComments={(p) => setCommentsFor(p.id)}
            onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
            onTag={applyFilter}
            onBlocked={(uid) => setPosts((prev) => prev.filter((p) => p.user.id !== uid))}
          />
        )}
      />

      <ClubsModal
        visible={clubsOpen}
        onClose={() => setClubsOpen(false)}
        onChanged={() =>
          void api
            .getClubs()
            .then((d) => setClubs({ joined: d.joined, suggested: d.suggested }))
            .catch(() => undefined)
        }
        onOpenClub={(key) => {
          clearFilter();
          setScope("clubs");
          setActiveClub(key);
        }}
      />

      <StoryViewer
        groups={stories}
        startIndex={viewer}
        onClose={() => setViewer(null)}
        onChanged={() => void load()}
      />
      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(user)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => {
          setCommentsFor(null);
          requireAuth();
        }}
        onCountChange={(id, count) =>
          setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, commentCount: count } : p)))
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  title: {
    marginTop: 4,
    fontSize: 32,
    fontWeight: "700",
    color: colors.ink,
    letterSpacing: -1,
  },
  headActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  headIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  badgeDot: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.social,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  badgeText: { color: "#fff", fontSize: 9.5, fontWeight: "700" },
  loginBtn: {
    backgroundColor: colors.social,
    borderRadius: radius.sm + 2,
    paddingHorizontal: 14,
    height: 36,
    justifyContent: "center",
  },
  loginText: { color: "#fff", fontWeight: "600" },
  stories: { paddingVertical: 16, gap: 12 },
  storyItem: { width: 64, alignItems: "center" },
  addStory: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.line3,
    backgroundColor: colors.sunken,
    alignItems: "center",
    justifyContent: "center",
  },
  addBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.bg,
    backgroundColor: colors.social,
    alignItems: "center",
    justifyContent: "center",
  },
  storyRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 2,
    backgroundColor: colors.social,
  },
  storyImg: {
    width: "100%",
    height: "100%",
    borderRadius: 28,
    borderWidth: 2.5,
    borderColor: colors.bg,
    backgroundColor: colors.surface2,
  },
  storyName: { marginTop: 5, fontSize: 11, fontWeight: "500", color: colors.ink2 },
  filterRow: { flexDirection: "row", marginBottom: 12 },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: hexA(colors.social, 0.25),
    backgroundColor: hexA(colors.social, 0.1),
  },
  filterText: { color: colors.social, fontWeight: "600", fontSize: 13 },
  seg: {
    flexDirection: "row",
    padding: 2,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sunken,
    marginBottom: 12,
  },
  segItem: { flex: 1, height: 32, borderRadius: 7, alignItems: "center", justifyContent: "center" },
  segItemOn: {
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.lineStrong,
    ...shadow.sm,
  },
  segText: { fontSize: 13, fontWeight: "500", color: colors.faint },
  segTextOn: { color: colors.ink },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 12,
    marginBottom: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: hexA(colors.danger, 0.2),
    backgroundColor: colors.dangerSoft,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 13 },
  retry: { color: colors.danger, fontWeight: "600", fontSize: 13 },
  empty: {
    alignItems: "center",
    paddingVertical: 40,
    paddingHorizontal: 24,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  emptyTile: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.socialSoft,
  },
  emptyTitle: { marginTop: 12, fontSize: 15, fontWeight: "600", color: colors.ink },
  emptyCopy: { marginTop: 4, fontSize: 13, color: colors.muted, textAlign: "center" },
  emptyBtn: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: radius.sm + 2,
    backgroundColor: colors.social,
  },
  emptyBtnText: { color: "#fff", fontWeight: "600" },
});
