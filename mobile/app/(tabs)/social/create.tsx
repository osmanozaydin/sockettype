import { Feather } from "@expo/vector-icons";
import { compressImage } from "@/src/lib/media";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { Avatar } from "@/src/components/social/Avatar";
import { TagChips, TagPicker } from "@/src/components/social/TagPicker";
import { RouteChip, RoutePicker } from "@/src/components/social/RouteShare";
import type { Club, PostBrandTag, PostStationTag, SavedRouteSummary } from "@/src/api/types";
import { colors, eyebrow, hexA, radius, shadow } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

type Topic = { id: string; name: string };

export default function SocialCreateScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [topicId, setTopicId] = useState<string | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [busy, setBusy] = useState<"upload" | "submit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tagOpen, setTagOpen] = useState(false);
  const [tagStations, setTagStations] = useState<PostStationTag[]>([]);
  const [tagBrands, setTagBrands] = useState<PostBrandTag[]>([]);
  const [shareRoute, setShareRoute] = useState<SavedRouteSummary | null>(null);
  const [routeOpen, setRouteOpen] = useState(false);
  const [clubKey, setClubKey] = useState<string | null>(null);
  const [joinedClubs, setJoinedClubs] = useState<Club[]>([]);
  // Kulüp akışından gelindiyse o kulübü önceden seç
  const { club: clubParam } = useLocalSearchParams<{ club?: string }>();
  const [seenClubParam, setSeenClubParam] = useState<string | undefined>(undefined);
  if (clubParam !== seenClubParam) {
    setSeenClubParam(clubParam);
    if (clubParam) setClubKey(clubParam);
  }
  // Rotalar sekmesindeki “Paylaş” ile gelindiyse rotayı ekle
  const { shareRoute: shareRouteId } = useLocalSearchParams<{ shareRoute?: string }>();
  useEffect(() => {
    if (!shareRouteId) return;
    let cancelled = false;
    api
      .getSavedRoutes()
      .then((d) => {
        const hit = d.routes.find((r) => r.id === shareRouteId);
        if (!cancelled && hit) setShareRoute(hit);
      })
      .catch(() => undefined);
    router.setParams({ shareRoute: undefined } as never);
    return () => {
      cancelled = true;
    };
  }, [shareRouteId, router]);

  useFocusEffect(
    useCallback(() => {
      api
        .getDiscover()
        .then((d) => setTopics(d.topics.map((t) => ({ id: t.id, name: t.name }))))
        .catch(() => setTopics([]));
      api
        .getClubs()
        .then((d) => setJoinedClubs(d.joined))
        .catch(() => setJoinedClubs([]));
    }, []),
  );

  async function pickAndUpload(source: "library" | "camera") {
    setError(null);
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(source === "camera" ? "Kamera izni gerekli" : "Galeri izni gerekli");
      return;
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 0.9,
      allowsEditing: true,
      aspect: [4, 3],
    };
    const picked =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    setBusy("upload");
    try {
      const file = await compressImage(asset.uri, "post");
      const { url } = await api.uploadFile({ uri: file.uri, mimeType: file.mimeType }, "social");
      setImageUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yükleme başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function submit() {
    if (!user) {
      router.push("/auth");
      return;
    }
    setBusy("submit");
    setError(null);
    try {
      if (!text.trim() && !imageUrl && !shareRoute) throw new Error("Metin, görsel ya da rota ekle");
      await api.createPost({
        text: text.trim(),
        imageUrl: imageUrl ?? undefined,
        topicIds: topicId ? [topicId] : undefined,
        stations: tagStations.length ? tagStations : undefined,
        brandIds: tagBrands.length ? tagBrands.map((b) => b.id) : undefined,
        routeId: shareRoute?.id,
        clubKey: clubKey && joinedClubs.some((c) => c.key === clubKey) ? clubKey : undefined,
      });
      const postedClub = clubKey;
      setShareRoute(null);
      setClubKey(null);
      setText("");
      setTagStations([]);
      setTagBrands([]);
      setImageUrl(null);
      setTopicId(null);
      router.navigate({
        pathname: "/(tabs)/social",
        params: postedClub
          ? { hashtag: undefined, topic: undefined, club: postedClub, label: `${joinedClubs.find((c) => c.key === postedClub)?.name ?? "Kulüp"} kulübü` }
          : { hashtag: undefined, topic: undefined, club: undefined, label: undefined },
      } as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Paylaşılamadı");
    } finally {
      setBusy(null);
    }
  }

  if (!user) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
        <View style={styles.lockTile}>
          <Feather name="edit-3" size={20} color={colors.social} />
        </View>
        <Text style={styles.lockTitle}>Paylaşmak için giriş yap</Text>
        <Text style={styles.lockCopy}>
          Gönderi ve 24 saatlik hikayeler paylaşmak için hesabına giriş yap.
        </Text>
        <Pressable style={styles.submit} onPress={() => router.push("/auth")}>
          <Text style={styles.submitText}>Giriş yap</Text>
        </Pressable>
      </View>
    );
  }

  const canSubmit = Boolean(text.trim() || imageUrl || shareRoute);
  const previewUri = api.absoluteUrl(imageUrl);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: glassTabClearance(insets) + 24,
          paddingHorizontal: 16,
        }}
      >
        <View style={styles.headRow}>
          <View>
            <Text style={eyebrow}>ST Sosyal</Text>
            <Text style={styles.title}>Gönderi paylaş</Text>
          </View>
          <Pressable
            style={styles.storyBtn}
            onPress={() => router.push("/story/new")}
            accessibilityLabel="Hikaye oluştur"
          >
            <Feather name="aperture" size={15} color={colors.social} />
            <Text style={styles.storyBtnText}>Hikaye</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.composer}>
            <Avatar name={user.name} src={user.avatarUrl} size={36} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder="Yolda neler oluyor? #etiket ekle"
              placeholderTextColor={colors.faint}
              multiline
              maxLength={2200}
              style={styles.input}
            />
          </View>

          {previewUri ? (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: previewUri }}
                style={styles.preview}
              />
              <Pressable style={styles.removeImg} onPress={() => setImageUrl(null)} hitSlop={6}>
                <Feather name="x" size={14} color="#fff" />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.tools}>
            <Pressable
              style={styles.tool}
              disabled={busy !== null}
              onPress={() => void pickAndUpload("library")}
            >
              {busy === "upload" ? (
                <ActivityIndicator size="small" color={colors.social} />
              ) : (
                <Feather name="image" size={17} color={colors.social} />
              )}
              <Text style={styles.toolText}>Galeri</Text>
            </Pressable>
            <Pressable
              style={styles.tool}
              disabled={busy !== null}
              onPress={() => void pickAndUpload("camera")}
            >
              <Feather name="camera" size={17} color={colors.social} />
              <Text style={styles.toolText}>Kamera</Text>
            </Pressable>
            <Pressable style={styles.tool} disabled={busy !== null} onPress={() => setTagOpen(true)}>
              <Feather name="map-pin" size={17} color={colors.social} />
              <Text style={styles.toolText}>Etiketle</Text>
            </Pressable>
            <Pressable style={styles.tool} disabled={busy !== null} onPress={() => setRouteOpen(true)}>
              <Feather name="navigation" size={17} color={colors.social} />
              <Text style={styles.toolText}>Rota</Text>
            </Pressable>
            <Text style={styles.counter}>
              {text.length}/2200
            </Text>
          </View>
        </View>

        <TagChips
          stations={tagStations}
          brands={tagBrands}
          onRemoveStation={(id) => setTagStations((p) => p.filter((s) => s.id !== id))}
          onRemoveBrand={(id) => setTagBrands((p) => p.filter((b) => b.id !== id))}
        />
        {shareRoute ? <RouteChip route={shareRoute} onRemove={() => setShareRoute(null)} /> : null}

        {joinedClubs.length > 0 ? (
          <>
            <Text style={[eyebrow, { marginTop: 18, marginBottom: 8 }]}>Kulübe paylaş (isteğe bağlı)</Text>
            <View style={styles.topics}>
              {joinedClubs.map((c) => {
                const on = clubKey === c.key;
                return (
                  <Pressable
                    key={c.key}
                    onPress={() => setClubKey(on ? null : c.key)}
                    style={[styles.topic, on && styles.topicOn]}
                  >
                    <Text style={[styles.topicText, on && { color: colors.social }]}>{c.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {topics.length > 0 ? (
          <>
            <Text style={[eyebrow, { marginTop: 18, marginBottom: 8 }]}>Konu (isteğe bağlı)</Text>
            <View style={styles.topics}>
              {topics.map((t) => {
                const on = topicId === t.id;
                return (
                  <Pressable
                    key={t.id}
                    onPress={() => setTopicId(on ? null : t.id)}
                    style={[styles.topic, on && styles.topicOn]}
                  >
                    <Text style={[styles.topicText, on && { color: colors.social }]}>{t.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={[styles.submit, (!canSubmit || busy !== null) && { opacity: 0.5 }]}
          disabled={!canSubmit || busy !== null}
          onPress={() => void submit()}
        >
          {busy === "submit" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="send" size={15} color="#fff" />
              <Text style={styles.submitText}>Paylaş</Text>
            </>
          )}
        </Pressable>
      </ScrollView>
      <RoutePicker visible={routeOpen} onClose={() => setRouteOpen(false)} onPick={setShareRoute} />
      <TagPicker
        visible={tagOpen}
        onClose={() => setTagOpen(false)}
        stations={tagStations}
        brands={tagBrands}
        onChange={(n) => {
          setTagStations(n.stations);
          setTagBrands(n.brands);
        }}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  title: { marginTop: 4, fontSize: 32, fontWeight: "700", letterSpacing: -1, color: colors.ink },
  headRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  storyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: hexA(colors.social, 0.1),
  },
  storyBtnText: { fontSize: 13, fontWeight: "600", color: colors.social },
  card: {
    marginTop: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    ...shadow.sm,
  },
  composer: { flexDirection: "row", gap: 10, padding: 14 },
  input: {
    flex: 1,
    minHeight: 110,
    paddingTop: 8,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: "top",
  },
  previewWrap: { paddingHorizontal: 14, paddingBottom: 12 },
  preview: {
    width: "100%",
    height: 220,
    borderRadius: radius.md,
    backgroundColor: colors.surface2,
  },
  removeImg: {
    position: "absolute",
    top: 8,
    right: 22,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  tools: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  tool: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: radius.sm,
    backgroundColor: hexA(colors.social, 0.08),
  },
  toolText: { fontSize: 13, fontWeight: "500", color: colors.social },
  counter: { marginLeft: "auto", fontSize: 11.5, color: colors.faint },
  topics: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  topic: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  topicOn: { borderColor: hexA(colors.social, 0.35), backgroundColor: hexA(colors.social, 0.1) },
  topicText: { fontSize: 13, fontWeight: "500", color: colors.ink2 },
  error: { marginTop: 12, color: colors.danger, fontWeight: "600" },
  submit: {
    marginTop: 18,
    height: 46,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius.md,
    backgroundColor: colors.social,
    alignSelf: "stretch",
  },
  submitText: { color: "#fff", fontWeight: "600", fontSize: 15 },
  lockTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.socialSoft,
  },
  lockTitle: { marginTop: 14, fontSize: 18, fontWeight: "600", color: colors.ink },
  lockCopy: { marginTop: 6, textAlign: "center", color: colors.muted, lineHeight: 20 },
});
