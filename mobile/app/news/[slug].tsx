import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { colors } from "@/src/theme";

export default function NewsDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const [article, setArticle] = useState<Awaited<
    ReturnType<typeof api.getNewsArticle>
  >["article"] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    void api
      .getNewsArticle(String(slug))
      .then((d) => setArticle(d.article))
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Haber yüklenemedi"),
      );
  }, [slug]);

  return (
    <View style={styles.root}>
      <Stack.Screen options={{ title: article?.title ?? "Haber" }} />
      {!article && !error ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 40 }} />
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {article ? (
        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 24,
          }}
        >
          <Text style={styles.meta}>
            {new Date(article.publishedAt).toLocaleDateString("tr-TR")} ·{" "}
            {article.author.name}
          </Text>
          <Text style={styles.title}>{article.title}</Text>
          <Text style={styles.summary}>{article.summary}</Text>
          {article.coverImage ? (
            <Image
              source={{
                uri: api.absoluteUrl(article.coverImage) ?? undefined,
              }}
              style={styles.cover}
            />
          ) : null}
          <Text style={styles.content}>{article.content}</Text>
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  error: { color: colors.danger, padding: 16, fontWeight: "700" },
  meta: { color: colors.muted, fontSize: 12, fontWeight: "600" },
  title: {
    marginTop: 8,
    letterSpacing: -0.8,
    fontSize: 28,
    fontWeight: "600",
    color: colors.ink,
    lineHeight: 34,
  },
  summary: { marginTop: 10, color: colors.muted, fontSize: 16, lineHeight: 24 },
  cover: {
    marginTop: 16,
    width: "100%",
    height: 220,
    borderRadius: 18,
    backgroundColor: colors.surface2,
  },
  content: {
    marginTop: 18,
    color: colors.ink,
    fontSize: 15,
    lineHeight: 24,
  },
});
