import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput } from "react-native";
import { api } from "@/src/api/client";
import { useAuth } from "@/src/context/AuthContext";
import { forgetDeviceKey } from "@/src/lib/e2e";
import { colors, radius } from "@/src/theme";

export default function DeleteAccountScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = password.length > 0 && confirm.trim().toLocaleUpperCase("tr-TR") === "SİL";

  const submit = () =>
    Alert.alert("Hesap kalıcı olarak silinsin mi?", "Bu işlem geri alınamaz.", [
      { text: "Vazgeç", style: "cancel" },
      {
        text: "Sil",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          setError(null);
          try {
            await api.deleteAccount(password);
            if (user) await forgetDeviceKey(user.id);
            await logout();
            router.dismissAll();
            router.replace("/(tabs)");
            Alert.alert("Hesabın silindi", "Tüm verilerin kalıcı olarak kaldırıldı.");
          } catch (e) {
            setError(e instanceof Error ? e.message : "Hesap silinemedi");
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.root} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Hesabı sil</Text>
        <Text style={styles.copy}>
          Hesabın; gönderilerin, yorumların, hikayelerin, şifreli mesajların, araçların, rotaların ve favorilerinle
          birlikte kalıcı olarak silinir. Bu işlem geri alınamaz.
        </Text>
        <Text style={styles.label}>Şifren</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          style={styles.input}
        />
        <Text style={styles.label}>Onaylamak için SİL yaz</Text>
        <TextInput value={confirm} onChangeText={setConfirm} autoCapitalize="characters" style={styles.input} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={[styles.danger, (!ready || busy) && { opacity: 0.45 }]}
          disabled={!ready || busy}
          onPress={submit}
        >
          {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.dangerText}>Hesabımı kalıcı olarak sil</Text>}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { padding: 22, gap: 10 },
  title: { fontSize: 26, fontWeight: "700", color: colors.danger, letterSpacing: -0.6 },
  copy: { fontSize: 14.5, lineHeight: 21, color: colors.muted, marginBottom: 8 },
  label: { fontSize: 13, fontWeight: "600", color: colors.ink2, marginTop: 6 },
  input: {
    height: 48,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    fontSize: 16,
    color: colors.ink,
  },
  error: { color: colors.danger, fontSize: 13.5 },
  danger: { marginTop: 14, height: 50, borderRadius: 999, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center" },
  dangerText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
