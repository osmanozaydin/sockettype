import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "@/src/api/client";
import { colors, radius } from "@/src/theme";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setState("busy");
    setError(null);
    try {
      await api.forgotPassword(email.trim());
      setState("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gönderilemedi");
      setState("idle");
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Text style={styles.title}>Şifreni sıfırla</Text>
      <Text style={styles.copy}>
        Hesabının e-posta adresini yaz; sana tek kullanımlık bir sıfırlama bağlantısı gönderelim. Bağlantıyı açınca yeni
        şifreni belirleyip uygulamada giriş yapabilirsin.
      </Text>
      {state === "sent" ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Bu adrese kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi. Bağlantı 1 saat geçerlidir; spam klasörünü
            de kontrol et.
          </Text>
          <Pressable style={styles.primary} onPress={() => router.back()}>
            <Text style={styles.primaryText}>Girişe dön</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="ornek@mail.com"
            placeholderTextColor={colors.faint}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoFocus
            style={styles.input}
          />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Pressable
            style={[styles.primary, (!email.includes("@") || state === "busy") && { opacity: 0.5 }]}
            disabled={!email.includes("@") || state === "busy"}
            onPress={() => void submit()}
          >
            {state === "busy" ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Bağlantı gönder</Text>}
          </Pressable>
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 22, gap: 14 },
  title: { fontSize: 26, fontWeight: "700", color: colors.ink, letterSpacing: -0.6 },
  copy: { fontSize: 14.5, lineHeight: 21, color: colors.muted },
  input: {
    height: 50,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    fontSize: 16,
    color: colors.ink,
  },
  error: { color: colors.danger, fontSize: 13.5 },
  notice: { gap: 14, padding: 14, borderRadius: radius.md, backgroundColor: colors.tealSoft },
  noticeText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  primary: { height: 50, borderRadius: 999, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
