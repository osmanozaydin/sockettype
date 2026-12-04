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
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { colors } from "@/src/theme";

type Article = Awaited<ReturnType<typeof api.getNews>>["articles"][number];

export default function NewsListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.getNews();
      setArticles(data.articles);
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
      <Stack.Screen options={{ title: "EV Haberleri" }} />
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 24,
        }}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} />
        }
      >
        <Text style={styles.lead}>
          Elektrikli araçlar ve şarj dünyasından seçilmiş haberler.
        </Text>
        {loading && !articles.length ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
        ) : null}
        <View style={{ gap: 12, marginTop: 12 }}>
          {articles.map((article) => (
            <Pressable
              key={article.id}
              style={styles.card}
              onPress={() => router.push(`/news/${article.slug}` as never)}
            >
              {article.coverImage ? (
                <Image
                  source={{
                    uri: api.absoluteUrl(article.coverImage) ?? undefined,
                  }}
                  style={styles.cover}
                />
              ) : (
                <View style={[styles.cover, styles.coverFallback]} />
              )}
              <View style={styles.body}>
                <Text style={styles.date}>
                  {new Date(article.publishedAt).toLocaleDateString("tr-TR")}
                </Text>
                <Text style={styles.title}>{article.title}</Text>
                <Text numberOfLines={3} style={styles.summary}>
                  {article.summary}
                </Text>
              </View>
            </Pressable>
          ))}
          {!loading && !articles.length ? (
            <Text style={styles.empty}>Henüz yayınlanmış haber yok.</Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  lead: { color: colors.muted, lineHeight: 20 },
  card: {
    backgroundColor: colors.elevated,
    borderRadius: 26,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.line,
  },
  cover: { width: "100%", height: 180, backgroundColor: colors.surface2 },
  coverFallback: { backgroundColor: colors.surface3 },
  body: { padding: 16 },
  date: { color: "#B3A9FF", fontSize: 11, fontWeight: "800", letterSpacing: 1, textTransform: "uppercase" },
  title: {
    marginTop: 6,
    fontSize: 19,
    fontWeight: "800",
    color: colors.ink,
    letterSpacing: -0.3,
  },
  summary: { marginTop: 6, color: colors.muted, lineHeight: 20 },
  empty: { color: colors.muted, marginTop: 24 },
});
