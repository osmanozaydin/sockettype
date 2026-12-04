import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Image,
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
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";

export default function SocialCreateScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"post" | "story">("post");

  async function pickAndUpload(folder: "social" | "stories") {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError("Galeri izni gerekli");
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      base64: true,
    });
    if (picked.canceled || !picked.assets[0]?.base64) return;
    const asset = picked.assets[0];
    const mime = asset.mimeType ?? "image/jpeg";
    const dataUrl = `data:${mime};base64,${asset.base64}`;
    setBusy(true);
    setError(null);
    try {
      const { url } = await api.uploadImage(dataUrl, folder);
      setImageUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yükleme başarısız");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!user) {
      router.push("/auth");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "story") {
        if (!imageUrl) throw new Error("Hikaye için görsel seçin");
        await api.createStory({ imageUrl, text: text.trim() || undefined });
      } else {
        if (!text.trim()) throw new Error("Metin gerekli");
        await api.createPost({
          text: text.trim(),
          imageUrl: imageUrl ?? undefined,
        });
      }
      setText("");
      setImageUrl(null);
      router.navigate("/(tabs)/social" as never);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Paylaşılamadı");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{
        paddingTop: insets.top + 16,
        paddingBottom: glassTabClearance(insets) + 24,
        paddingHorizontal: 16,
      }}
    >
      <Text style={styles.title}>Paylaş</Text>
      <View style={styles.modes}>
        <Pressable
          style={[styles.mode, mode === "post" && styles.modeOn]}
          onPress={() => setMode("post")}
        >
          <Text style={[styles.modeText, mode === "post" && styles.modeTextOn]}>
            Gönderi
          </Text>
        </Pressable>
        <Pressable
          style={[styles.mode, mode === "story" && styles.modeOn]}
          onPress={() => setMode("story")}
        >
          <Text
            style={[styles.modeText, mode === "story" && styles.modeTextOn]}
          >
            Hikaye
          </Text>
        </Pressable>
      </View>

      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={
          mode === "post"
            ? "Ne düşünüyorsun? #hashtag ekle"
            : "Hikaye yazısı (opsiyonel)"
        }
        placeholderTextColor={colors.muted}
        multiline
        style={styles.input}
      />

      <Pressable
        style={styles.pick}
        onPress={() =>
          void pickAndUpload(mode === "story" ? "stories" : "social")
        }
      >
        <Text style={styles.pickText}>
          {busy ? "Yükleniyor…" : "Görsel seç"}
        </Text>
      </Pressable>

      {imageUrl ? (
        <Image
          source={{ uri: api.absoluteUrl(imageUrl) ?? undefined }}
          style={styles.preview}
        />
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.submit, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={() => void submit()}
      >
        <Text style={styles.submitText}>
          {mode === "story" ? "Hikaye at" : "Paylaş"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  title: { letterSpacing: -0.8,
    fontSize: 32, fontWeight: "600", color: colors.ink },
  modes: { flexDirection: "row", gap: 8, marginTop: 16, marginBottom: 12 },
  mode: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.elevated,
  },
  modeOn: { backgroundColor: colors.social },
  modeText: { fontWeight: "700", color: colors.muted },
  modeTextOn: { color: "#fff" },
  input: {
    minHeight: 120,
    borderRadius: 18,
    backgroundColor: colors.elevated,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 14,
    textAlignVertical: "top",
    color: colors.ink,
  },
  pick: {
    marginTop: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.elevated,
    padding: 14,
    alignItems: "center",
  },
  pickText: { fontWeight: "600", color: colors.ink },
  preview: {
    marginTop: 12,
    width: "100%",
    height: 220,
    borderRadius: 18,
    backgroundColor: colors.surface2,
  },
  error: { marginTop: 10, color: colors.danger, fontWeight: "700" },
  submit: {
    marginTop: 16,
    backgroundColor: colors.social,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  submitText: { color: "#fff", fontWeight: "600" },
});
