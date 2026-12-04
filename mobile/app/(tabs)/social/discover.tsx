import { useCallback, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function SocialDiscoverScreen() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<Awaited<
    ReturnType<typeof api.getDiscover>
  > | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      setData(await api.getDiscover());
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
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: glassTabClearance(insets) + 20,
        paddingHorizontal: 16,
      }}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void load()} />
      }
    >
      <Text style={styles.title}>Keşfet</Text>
      <Text style={styles.sub}>Gündem hashtag’ler ve öne çıkanlar</Text>

      <Text style={styles.section}>Hashtag’ler</Text>
      <View style={styles.wrap}>
        {(data?.hashtags ?? []).map((h) => (
          <View key={h.tag} style={styles.chip}>
            <Text style={styles.chipText}>
              #{h.tag} · {h.count}
            </Text>
          </View>
        ))}
      </View>

      <Text style={styles.section}>Konular</Text>
      <View style={{ gap: 10 }}>
        {(data?.topics ?? []).map((t) => (
          <Pressable key={t.id} style={styles.topic}>
            <Text style={styles.topicTitle}>{t.name}</Text>
            <Text style={styles.topicCopy}>{t.description}</Text>
            <Text style={styles.topicMeta}>{t.postCount} gönderi</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>Trend</Text>
      <View style={{ gap: 10 }}>
        {(data?.trending ?? []).map((p) => (
          <View key={p.id} style={styles.topic}>
            <Text style={styles.topicMeta}>@{p.user.username}</Text>
            <Text style={styles.topicCopy}>{p.text}</Text>
            <Text style={styles.like}>♥ {p.likeCount}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { letterSpacing: -0.8,
    fontSize: 32, fontWeight: "600", color: colors.ink },
  sub: { marginTop: 6, color: colors.muted, marginBottom: 18 },
  section: {
    marginTop: 18,
    marginBottom: 10,
    fontSize: 16,
    fontWeight: "600",
    color: colors.ink,
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    backgroundColor: colors.dangerSoft,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipText: { color: colors.social, fontWeight: "700", fontSize: 13 },
  topic: {
    backgroundColor: colors.elevated,
    borderRadius: 18,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  topicTitle: { fontSize: 17, fontWeight: "600", color: colors.ink },
  topicCopy: { marginTop: 4, color: colors.muted, lineHeight: 20 },
  topicMeta: { marginTop: 8, color: colors.accent, fontWeight: "700", fontSize: 12 },
  like: { marginTop: 8, color: colors.social, fontWeight: "600" },
});
