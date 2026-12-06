import { Feather } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { AppNotification } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { timeAgo } from "@/src/lib/time";
import { colors, radius } from "@/src/theme";

const META: Record<string, { icon: keyof typeof Feather.glyphMap; tone: string }> = {
  like: { icon: "heart", tone: colors.social },
  comment: { icon: "message-circle", tone: colors.accent },
  follow: { icon: "user-plus", tone: colors.violet },
  follow_request: { icon: "user-plus", tone: colors.violet },
  follow_accept: { icon: "user-check", tone: colors.teal },
  mention: { icon: "at-sign", tone: colors.cyan },
  story_mention: { icon: "at-sign", tone: colors.amber },
  dm: { icon: "send", tone: colors.ink },
  moderation: { icon: "shield", tone: colors.danger },
  report_resolved: { icon: "check-circle", tone: colors.teal },
  missed_call: { icon: "phone-missed", tone: colors.danger },
  route_save: { icon: "navigation", tone: colors.teal },
};

type Item = AppNotification & { resolved?: "accepted" | "declined"; backRequested?: boolean };

function describe(n: Item) {
  switch (n.type) {
    case "follow_request":
      return n.resolved === "accepted"
        ? "artık seni takip ediyor."
        : n.resolved === "declined"
          ? "takip isteğini reddettin."
          : n.requestPending
            ? "seni takip etmek istiyor."
            : "takip isteği gönderdi.";
    case "follow_accept":
      return "takip isteğini onayladı.";
    case "like":
      return "gönderini beğendi.";
    case "comment":
      return `yorum yaptı: ${n.text ?? ""}`;
    case "follow":
      return "seni takip etmeye başladı.";
    case "mention":
      return `senden bahsetti: ${n.text ?? ""}`;
    case "story_mention":
      return "hikayesinde senden bahsetti.";
    case "dm":
      return "sana yeni bir mesaj gönderdi.";
    case "missed_call":
      return "seni aradı (cevapsız sesli arama).";
    case "route_save":
      return `paylaştığın rotayı kaydetti${n.text ? `: ${n.text}` : "."}`;
    default:
      return n.text ?? "";
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [items, setItems] = useState<Item[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.getNotifications();
      setItems(d.notifications);
      setMore(d.notifications.length >= 40);
      if (d.unread) {
        await api.markNotificationsRead().catch(() => undefined);
        void refreshUser();
      }
    } catch {
      setItems((x) => x ?? []);
    } finally {
      setRefreshing(false);
    }
  }, [refreshUser]);

  const userId = user?.id;
  useFocusEffect(
    useCallback(() => {
      if (userId) void load();
    }, [userId, load]),
  );

  const loadMore = async () => {
    const last = items?.at(-1);
    if (!more || !last) return;
    const d = await api.getNotifications(last.createdAt).catch(() => null);
    if (!d) return;
    setItems((prev) => [...(prev ?? []), ...d.notifications]);
    setMore(d.notifications.length >= 40);
  };

  const open = (n: AppNotification) => {
    if (n.type === "dm") return router.push("/messages");
    if (n.type === "missed_call" && n.actor) return router.push({ pathname: "/messages", params: { to: n.actor.id } } as never);
    if (n.post) {
      return router.push({
        pathname: "/post/[id]",
        params: { id: n.post.id, comments: n.type === "comment" || n.commentId ? "1" : "0" },
      } as never);
    }
    if (n.actor) router.push({ pathname: "/user/[username]", params: { username: n.actor.username } } as never);
  };

  const answerRequest = (n: Item, action: "accept" | "decline") => {
    if (!n.actor) return;
    api
      .answerFollowRequest(n.actor.id, action)
      .then(() =>
        setItems((prev) =>
          (prev ?? []).map((x) =>
            x.id === n.id ? { ...x, requestPending: false, resolved: action === "accept" ? "accepted" : "declined" } : x,
          ),
        ),
      )
      .catch(() => undefined);
  };

  const followBack = (n: AppNotification) => {
    if (!n.actor) return;
    const actorId = n.actor.id;
    api
      .toggleFollow(actorId)
      .then((r) =>
        setItems((prev) => (prev ?? []).map((x) => (x.actor?.id === actorId ? { ...x, followingBack: r.following, backRequested: Boolean(r.requested) } : x))),
      )
      .catch(() => undefined);
  };

  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Bildirimlerini görmek için giriş yap.</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/auth")}>
          <Text style={styles.primaryText}>Giriş yap</Text>
        </Pressable>
      </View>
    );
  }
  if (items === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.muted} />
      </View>
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(n) => n.id}
      onEndReached={() => void loadMore()}
      contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load();
          }}
        />
      }
      ListEmptyComponent={
        <View style={styles.center}>
          <Feather name="bell" size={22} color={colors.faint} />
          <Text style={styles.emptyTitle}>Henüz bildirim yok</Text>
          <Text style={styles.emptyCopy}>Beğeniler, yorumlar, takipler ve mesajlar burada görünür.</Text>
        </View>
      }
      renderItem={({ item: n }) => {
        const meta = META[n.type] ?? META.moderation;
        const img = api.absoluteUrl(n.post?.imageUrl);
        return (
          <Pressable onPress={() => open(n)} style={[styles.row, !n.read && styles.unread]}>
            <View>
              {n.actor ? (
                <Avatar name={n.actor.name} src={n.actor.avatarUrl} size={44} />
              ) : (
                <View style={styles.sysAvatar}>
                  <Feather name="shield" size={18} color={colors.ink} />
                </View>
              )}
              <View style={[styles.badge, { backgroundColor: meta.tone }]}>
                <Feather name={meta.icon} size={10} color="#fff" />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.text} numberOfLines={3}>
                <Text style={styles.bold}>{n.actor ? n.actor.username : "SocketType"} </Text>
                {describe(n)}
              </Text>
              <Text style={styles.time}>{timeAgo(n.createdAt)}</Text>
            </View>
            {n.type === "follow_request" && n.actor && n.requestPending ? (
              <View style={styles.reqRow}>
                <Pressable onPress={() => answerRequest(n, "accept")} style={styles.followBtn} accessibilityLabel="Takip isteğini onayla">
                  <Text style={styles.followText}>Onayla</Text>
                </Pressable>
                <Pressable
                  onPress={() => answerRequest(n, "decline")}
                  style={[styles.followBtn, styles.followingBtn]}
                  accessibilityLabel="Takip isteğini reddet"
                >
                  <Text style={[styles.followText, { color: colors.ink }]}>Reddet</Text>
                </Pressable>
              </View>
            ) : (n.type === "follow" || n.type === "follow_accept" || n.resolved === "accepted") && n.actor ? (
              <Pressable
                onPress={() => followBack(n)}
                style={[styles.followBtn, (n.followingBack || n.backRequested) && styles.followingBtn]}
              >
                <Text style={[styles.followText, (n.followingBack || n.backRequested) && { color: colors.ink }]}>
                  {n.followingBack ? "Takiptesin" : n.backRequested ? "İstek gönderildi" : "Geri takip"}
                </Text>
              </Pressable>
            ) : img ? (
              <Image source={{ uri: img }} style={styles.thumb} alt="" />
            ) : null}
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: colors.ink, textAlign: "center" },
  emptyCopy: { fontSize: 13.5, color: colors.muted, textAlign: "center" },
  primary: { marginTop: 8, height: 44, paddingHorizontal: 22, borderRadius: 999, backgroundColor: colors.ink, justifyContent: "center" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  unread: { backgroundColor: colors.socialSoft },
  sysAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.sunken, alignItems: "center", justifyContent: "center" },
  badge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { fontSize: 14, lineHeight: 19, color: colors.ink2 },
  bold: { fontWeight: "700", color: colors.ink },
  time: { marginTop: 2, fontSize: 12, color: colors.faint },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.sunken },
  followBtn: { height: 32, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.social, justifyContent: "center" },
  followingBtn: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineStrong },
  followText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  reqRow: { flexDirection: "row", gap: 6 },
});
