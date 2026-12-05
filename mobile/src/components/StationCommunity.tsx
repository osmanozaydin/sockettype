import { Feather } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "@/src/api/client";
import type { StationCommunity as Community, StationStatus } from "@/src/api/types";
import { showOptions } from "@/src/lib/actions";
import { compressImage } from "@/src/lib/media";
import { startReport } from "@/src/lib/report";
import { timeAgo } from "@/src/lib/time";
import { colors, hexA, radius } from "@/src/theme";
import { Avatar } from "./social/Avatar";

const STATUS: Array<{ id: StationStatus; label: string; icon: keyof typeof Feather.glyphMap; tint: string }> = [
  { id: "working", label: "Çalışıyor", icon: "check-circle", tint: colors.teal },
  { id: "charged", label: "Şarj ettim", icon: "battery-charging", tint: colors.accent },
  { id: "busy", label: "Dolu / sıra", icon: "clock", tint: colors.warn },
  { id: "broken", label: "Arızalı", icon: "alert-triangle", tint: colors.danger },
];
const LABEL = Object.fromEntries(STATUS.map((s) => [s.id, s])) as Record<StationStatus, (typeof STATUS)[number]>;

/** İstasyon topluluğu: anlık durum bildirimi, puan, fotoğraflı yorumlar, etiketli gönderiler. */
export function StationCommunity({
  stationId,
  stationName,
  loggedIn,
  onRequireAuth,
}: {
  stationId: number;
  stationName: string;
  loggedIn: boolean;
  onRequireAuth: () => void;
}) {
  const router = useRouter();
  const [data, setData] = useState<Community | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [rating, setRating] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<"status" | "upload" | "send" | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api.getStationCommunity(stationId));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Topluluk yüklenemedi");
    }
  }, [stationId]);

  useEffect(() => {
    let cancelled = false;
    api
      .getStationCommunity(stationId)
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Topluluk yüklenemedi"));
    return () => {
      cancelled = true;
    };
  }, [stationId]);

  const sendStatus = (status: StationStatus) => {
    if (!loggedIn) return onRequireAuth();
    setBusy("status");
    api
      .reportStationStatus(stationId, status)
      .then(load)
      .catch((e) => Alert.alert("Gönderilemedi", e instanceof Error ? e.message : "Hata"))
      .finally(() => setBusy(null));
  };

  const pickPhoto = async () => {
    if (!loggedIn) return onRequireAuth();
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
    if (picked.canceled || !picked.assets[0]) return;
    setBusy("upload");
    try {
      const file = await compressImage(picked.assets[0].uri, "post");
      const { url } = await api.uploadFile({ uri: file.uri, mimeType: file.mimeType }, "social");
      setImageUrl(url);
    } catch (e) {
      Alert.alert("Yüklenemedi", e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(null);
    }
  };

  const send = () => {
    if (!loggedIn) return onRequireAuth();
    if (!text.trim()) return;
    setBusy("send");
    api
      .addStationComment(stationId, {
        text: text.trim(),
        rating: rating || undefined,
        imageUrl: imageUrl ?? undefined,
      })
      .then(() => {
        setText("");
        setRating(0);
        setImageUrl(null);
        return load();
      })
      .catch((e) => Alert.alert("Gönderilemedi", e instanceof Error ? e.message : "Hata"))
      .finally(() => setBusy(null));
  };

  const commentMenu = (c: Community["comments"][number]) => {
    if (c.mine) {
      showOptions("Yorum", [
        {
          label: "Yorumu sil",
          destructive: true,
          onPress: () => {
            api.deleteStationComment(c.id).then(load).catch(() => undefined);
          },
        },
      ]);
    } else {
      if (!loggedIn) return onRequireAuth();
      startReport({ targetType: "station_comment", targetId: c.id, user: c.user });
    }
  };

  const current = data?.status ? LABEL[data.status.status] : null;

  return (
    <View style={styles.root}>
      <View style={styles.headRow}>
        <Text style={styles.heading}>Topluluk</Text>
        {data?.rating ? (
          <View style={styles.ratingPill}>
            <Feather name="star" size={12} color={colors.warn} />
            <Text style={styles.ratingText}>
              {data.rating.avg.toFixed(1)} · {data.rating.count}
            </Text>
          </View>
        ) : null}
      </View>

      {error && !data ? <Text style={styles.muted}>{error}</Text> : null}
      {!data && !error ? <ActivityIndicator color={colors.social} style={{ marginTop: 8 }} /> : null}

      {current && data?.status ? (
        <View style={[styles.current, { borderColor: hexA(current.tint, 0.3), backgroundColor: hexA(current.tint, 0.08) }]}>
          <Feather name={current.icon} size={14} color={current.tint} />
          <Text style={styles.currentText}>
            Son bildirim: {current.label} · {timeAgo(data.status.at)}
          </Text>
        </View>
      ) : data ? (
        <Text style={styles.muted}>Son 24 saatte durum bildirimi yok.</Text>
      ) : null}

      <Text style={styles.sub}>Şu an durum ne?</Text>
      <View style={styles.statusRow}>
        {STATUS.map((s) => (
          <Pressable
            key={s.id}
            style={styles.statusBtn}
            disabled={busy !== null}
            onPress={() => sendStatus(s.id)}
          >
            <Feather name={s.icon} size={15} color={s.tint} />
            <Text style={styles.statusText}>{s.label}</Text>
            {data?.last24h[s.id] ? <Text style={styles.statusCount}>{data.last24h[s.id]}</Text> : null}
          </Pressable>
        ))}
      </View>

      <Text style={styles.sub}>Yorum yaz</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setRating(rating === n ? 0 : n)} hitSlop={4}>
            <Feather name="star" size={20} color={n <= rating ? colors.warn : colors.line3} />
          </Pressable>
        ))}
      </View>
      <View style={styles.composer}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Deneyimini paylaş (fiyat, sıra, park…)"
          placeholderTextColor={colors.faint}
          multiline
          maxLength={1000}
          style={styles.input}
        />
        <Pressable onPress={() => void pickPhoto()} disabled={busy !== null} hitSlop={6}>
          {busy === "upload" ? (
            <ActivityIndicator size="small" color={colors.social} />
          ) : (
            <Feather name="camera" size={18} color={imageUrl ? colors.social : colors.muted} />
          )}
        </Pressable>
        <Pressable onPress={send} disabled={busy !== null || !text.trim()} hitSlop={6}>
          {busy === "send" ? (
            <ActivityIndicator size="small" color={colors.social} />
          ) : (
            <Feather name="send" size={18} color={text.trim() ? colors.social : colors.line3} />
          )}
        </Pressable>
      </View>
      {imageUrl ? (
        <View style={styles.previewWrap}>
          <Image source={{ uri: api.absoluteUrl(imageUrl) ?? undefined }} style={styles.preview} alt="" />
          <Pressable style={styles.removeImg} onPress={() => setImageUrl(null)}>
            <Feather name="x" size={12} color="#fff" />
          </Pressable>
        </View>
      ) : null}

      {data?.comments.map((c) => (
        <View key={c.id} style={styles.comment}>
          <Avatar name={c.user.name} src={c.user.avatarUrl} size={28} />
          <View style={{ flex: 1 }}>
            <View style={styles.commentHead}>
              <Text style={styles.commentUser} numberOfLines={1}>
                @{c.user.username}
              </Text>
              {c.rating ? (
                <Text style={styles.commentRating}>{"★".repeat(c.rating)}</Text>
              ) : null}
              <Text style={styles.muted}>{timeAgo(c.createdAt)}</Text>
              <Pressable onPress={() => commentMenu(c)} hitSlop={8} style={{ marginLeft: "auto" }}>
                <Feather name="more-horizontal" size={15} color={colors.faint} />
              </Pressable>
            </View>
            <Text style={styles.commentText}>{c.text}</Text>
            {c.imageUrl ? (
              <Image source={{ uri: api.absoluteUrl(c.imageUrl) ?? undefined }} style={styles.commentImg} alt="" />
            ) : null}
          </View>
        </View>
      ))}

      {data && data.posts.length > 0 ? (
        <Pressable
          style={styles.postsLink}
          onPress={() =>
            router.push({
              pathname: "/station-posts",
              params: { station: String(stationId), label: stationName },
            } as never)
          }
        >
          <Feather name="hash" size={14} color={colors.social} />
          <Text style={styles.postsText}>Bu istasyonun etiketlendiği {data.posts.length} gönderi</Text>
          <Feather name="chevron-right" size={15} color={colors.faint} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.line },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  heading: { fontSize: 16, fontWeight: "700", color: colors.ink },
  ratingPill: { flexDirection: "row", alignItems: "center", gap: 4 },
  ratingText: { fontSize: 12.5, fontWeight: "600", color: colors.ink2 },
  muted: { color: colors.muted, fontSize: 12.5, marginTop: 6 },
  current: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 9,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
  },
  currentText: { fontSize: 13, fontWeight: "500", color: colors.ink },
  sub: { marginTop: 14, fontSize: 13, fontWeight: "600", color: colors.ink2 },
  statusRow: { marginTop: 8, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  statusBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  statusText: { fontSize: 12.5, fontWeight: "600", color: colors.ink },
  statusCount: { fontSize: 11.5, fontWeight: "700", color: colors.muted },
  stars: { marginTop: 8, flexDirection: "row", gap: 6 },
  composer: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, maxHeight: 90, fontSize: 14, color: colors.ink },
  previewWrap: { marginTop: 8, alignSelf: "flex-start" },
  preview: { width: 84, height: 84, borderRadius: radius.sm },
  removeImg: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  comment: { marginTop: 12, flexDirection: "row", gap: 10 },
  commentHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  commentUser: { fontSize: 13, fontWeight: "600", color: colors.ink, flexShrink: 1 },
  commentRating: { fontSize: 11, color: colors.warn },
  commentText: { marginTop: 2, fontSize: 13.5, lineHeight: 19, color: colors.ink },
  commentImg: { marginTop: 6, width: "100%", aspectRatio: 4 / 3, borderRadius: radius.sm },
  postsLink: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 11,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  postsText: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.ink },
});
