import { Feather } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { Avatar } from "@/src/components/social/Avatar";
import { CommentsSheet } from "@/src/components/social/CommentsSheet";
import { SearchResults } from "@/src/components/social/SearchResults";
import { useAuth } from "@/src/context/AuthContext";
import { colors, eyebrow, hexA, mono, radius } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Discover = Awaited<ReturnType<typeof api.getDiscover>>;

export default function SocialDiscoverScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(() =>
    typeof params.q === "string" ? params.q : "",
  );
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const searching = query.trim().length > 0;
  const [data, setData] = useState<Discover | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api.getDiscover());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Keşfet yüklenemedi");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openFeed = (params: {
    hashtag?: string;
    topic?: string;
    label: string;
  }) => router.navigate({ pathname: "/(tabs)/social", params } as never);

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets) + 20,
          paddingHorizontal: 16,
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
      >
        <Text style={eyebrow}>ST Sosyal</Text>
        <Text style={styles.title}>Keşfet</Text>

        <View style={styles.searchBar}>
          <Feather name="search" size={17} color={colors.faint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Kişi, gönderi ya da #etiket ara"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            clearButtonMode="never"
            style={styles.searchInput}
          />
          {searching ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={10}
              accessibilityLabel="Aramayı temizle"
            >
              <Feather name="x-circle" size={17} color={colors.faint} />
            </Pressable>
          ) : null}
        </View>

        {searching ? (
          <SearchResults
            query={query}
            onComments={(p) => setCommentsFor(p.id)}
            onTag={(f) => {
              setQuery("");
              openFeed(f);
            }}
          />
        ) : null}

        {!searching && error ? (
          <Pressable style={styles.errorBox} onPress={() => void load()}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retry}>Tekrar dene</Text>
          </Pressable>
        ) : null}

        {!searching && !data && !error ? (
          <ActivityIndicator color={colors.social} style={{ marginTop: 40 }} />
        ) : null}

        {!searching && data ? (
          <>
            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Gündemdeki etiketler</Text>
                <Text style={eyebrow}>7 gün</Text>
              </View>
              <View style={styles.wrap}>
                {data.hashtags.length === 0 ? (
                  <Text style={styles.muted}>
                    Son 7 günde etiket kullanılmadı. Gönderine #etiket ekleyerek
                    başlat.
                  </Text>
                ) : (
                  data.hashtags.map((h) => (
                    <Pressable
                      key={h.tag}
                      style={styles.chip}
                      onPress={() =>
                        openFeed({ hashtag: h.tag, label: `#${h.tag}` })
                      }
                    >
                      <Text style={styles.chipText}>
                        <Text style={{ color: colors.social }}>#</Text>
                        {h.tag}
                      </Text>
                      <Text style={styles.chipCount}>{h.count}</Text>
                    </Pressable>
                  ))
                )}
              </View>
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Konular</Text>
                <Text style={eyebrow}>
                  {String(data.topics.length).padStart(2, "0")}
                </Text>
              </View>
              {data.topics.map((t, i) => (
                <Pressable
                  key={t.id}
                  onPress={() => openFeed({ topic: t.slug, label: t.name })}
                  style={({ pressed }) => [
                    styles.row,
                    i < data.topics.length - 1 && styles.rowDivider,
                    pressed && { backgroundColor: colors.surface3 },
                  ]}
                >
                  <View style={styles.tile}>
                    <Feather name="hash" size={15} color={colors.social} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{t.name}</Text>
                    <Text style={styles.rowCopy} numberOfLines={1}>
                      {t.description}
                    </Text>
                  </View>
                  <Text style={styles.rowMeta}>{t.postCount}</Text>
                  <Feather
                    name="chevron-right"
                    size={16}
                    color={colors.faint}
                  />
                </Pressable>
              ))}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>Öne çıkanlar</Text>
                <Text style={eyebrow}>Beğeniye göre</Text>
              </View>
              {data.trending.length === 0 ? (
                <Text style={[styles.muted, { padding: 16 }]}>
                  Bu hafta henüz gönderi yok.
                </Text>
              ) : (
                data.trending.map((p, i) => (
                  <Pressable
                    key={p.id}
                    onPress={() =>
                      router.push({
                        pathname: "/user/[username]",
                        params: { username: p.user.username },
                      } as never)
                    }
                    style={({ pressed }) => [
                      styles.row,
                      { alignItems: "flex-start" },
                      i < data.trending.length - 1 && styles.rowDivider,
                      pressed && { backgroundColor: colors.surface3 },
                    ]}
                  >
                    <Text style={styles.rank}>
                      {String(i + 1).padStart(2, "0")}
                    </Text>
                    <Avatar
                      name={p.user.name}
                      src={p.user.avatarUrl}
                      size={28}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.trendUser}>@{p.user.username}</Text>
                      <Text style={styles.trendText} numberOfLines={3}>
                        {p.text || "Görsel paylaşım"}
                      </Text>
                    </View>
                    <View style={styles.likes}>
                      <Feather name="heart" size={12} color={colors.social} />
                      <Text style={styles.likesText}>{p.likeCount}</Text>
                    </View>
                  </Pressable>
                ))
              )}
            </View>
          </>
        ) : null}
      </ScrollView>

      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(user)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => {
          setCommentsFor(null);
          router.push("/auth");
        }}
        onCountChange={() => undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: {
    marginTop: 4,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: -1,
    color: colors.ink,
  },
  searchBar: {
    marginTop: 14,
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  searchInput: { flex: 1, height: "100%", fontSize: 15, color: colors.ink },
  errorBox: {
    flexDirection: "row",
    padding: 12,
    marginBottom: 12,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { flex: 1, color: colors.danger, fontSize: 13 },
  retry: { color: colors.danger, fontWeight: "600", fontSize: 13 },
  card: {
    marginBottom: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cardTitle: { fontSize: 13.5, fontWeight: "600", color: colors.ink },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, padding: 14 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: colors.line },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: hexA(colors.social, 0.2),
    backgroundColor: hexA(colors.social, 0.1),
  },
  rowTitle: { fontSize: 14, fontWeight: "600", color: colors.ink },
  rowCopy: { marginTop: 2, fontSize: 12.5, color: colors.muted },
  rowMeta: { fontSize: 12, color: colors.faint, fontFamily: mono },
  rank: {
    width: 20,
    paddingTop: 6,
    fontSize: 12,
    color: colors.faint,
    fontFamily: mono,
  },
  trendUser: { fontSize: 12, fontWeight: "500", color: colors.muted },
  trendText: { marginTop: 2, fontSize: 14, lineHeight: 20, color: colors.ink },
  likes: { flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 4 },
  likesText: { fontSize: 12, color: colors.social, fontWeight: "600" },
});
