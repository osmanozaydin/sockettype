import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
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

type Post = Awaited<ReturnType<typeof api.getSocialPosts>>["posts"][number];
type StoryGroup = Awaited<ReturnType<typeof api.getStories>>["groups"][number];

export default function SocialFeedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewer, setViewer] = useState<StoryGroup | null>(null);

  const load = useCallback(async () => {
    try {
      const [feed, storyData] = await Promise.all([
        api.getSocialPosts(),
        api.getStories(),
      ]);
      setPosts(feed.posts);
      setStories(storyData.groups);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets) + 20,
        }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} />
        }
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>Uygulama içinde</Text>
            <Text style={styles.title}>ST Sosyal</Text>
          </View>
          {!user ? (
            <Pressable
              style={styles.loginBtn}
              onPress={() => router.push("/auth")}
            >
              <Text style={styles.loginText}>Giriş</Text>
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.stories}
        >
          {stories.map((group) => (
            <Pressable
              key={group.user.id}
              style={styles.storyItem}
              onPress={() => setViewer(group)}
            >
              <View style={styles.storyRing}>
                <Image
                  source={{
                    uri:
                      api.absoluteUrl(
                        group.user.avatarUrl || group.stories[0]?.imageUrl,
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

        {loading && !posts.length ? (
          <ActivityIndicator color="#C2410C" style={{ marginTop: 40 }} />
        ) : null}

        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {posts.map((post) => (
            <View key={post.id} style={styles.card}>
              <Text style={styles.user}>@{post.user.username}</Text>
              <Text style={styles.text}>{post.text}</Text>
              {post.imageUrl ? (
                <Image
                  source={{ uri: api.absoluteUrl(post.imageUrl) ?? undefined }}
                  style={styles.postImage}
                />
              ) : null}
              <View style={styles.row}>
                <Pressable
                  onPress={() => {
                    if (!user) {
                      router.push("/auth");
                      return;
                    }
                    void api.toggleLike(post.id).then((r) => {
                      setPosts((prev) =>
                        prev.map((p) =>
                          p.id === post.id
                            ? {
                                ...p,
                                likedByMe: r.liked,
                                likeCount: r.likeCount,
                              }
                            : p,
                        ),
                      );
                    });
                  }}
                >
                  <Text
                    style={[
                      styles.like,
                      post.likedByMe && { color: "#C2410C" },
                    ]}
                  >
                    ♥ {post.likeCount}
                  </Text>
                </Pressable>
                <Text style={styles.tags}>
                  {post.hashtags.map((t) => `#${t}`).join(" ")}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {viewer ? (
        <Pressable style={styles.viewer} onPress={() => setViewer(null)}>
          <Image
            source={{
              uri: api.absoluteUrl(viewer.stories[0]?.imageUrl) ?? undefined,
            }}
            style={styles.viewerImg}
            resizeMode="contain"
          />
          <Text style={styles.viewerCaption}>@{viewer.user.username}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFF7F2" },
  header: {
    paddingHorizontal: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  eyebrow: {
    color: "#C2410C",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  title: { marginTop: 4, fontSize: 32, fontWeight: "900", color: colors.ink },
  loginBtn: {
    backgroundColor: "#C2410C",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  loginText: { color: "#fff", fontWeight: "800" },
  stories: { paddingHorizontal: 16, paddingVertical: 16, gap: 12 },
  storyItem: { width: 68, alignItems: "center" },
  storyRing: {
    width: 58,
    height: 58,
    borderRadius: 29,
    padding: 2,
    borderWidth: 2,
    borderColor: "#C2410C",
  },
  storyImg: { width: "100%", height: "100%", borderRadius: 26, backgroundColor: "#eee" },
  storyName: { marginTop: 4, fontSize: 10, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  user: { fontWeight: "800", color: colors.ink },
  text: { marginTop: 8, fontSize: 15, lineHeight: 22, color: colors.ink },
  postImage: {
    marginTop: 10,
    width: "100%",
    height: 220,
    borderRadius: 16,
    backgroundColor: "#f0f0f0",
  },
  row: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 10 },
  like: { fontWeight: "800", color: colors.muted },
  tags: { flex: 1, color: colors.accent, fontSize: 12, fontWeight: "700" },
  viewer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    padding: 16,
    zIndex: 50,
  },
  viewerImg: { width: "100%", height: "70%" },
  viewerCaption: {
    color: "#fff",
    textAlign: "center",
    marginTop: 12,
    fontWeight: "700",
  },
});
