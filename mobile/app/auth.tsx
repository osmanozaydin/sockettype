import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";
import { api } from "@/src/api/client";

export default function AuthScreen() {
  const router = useRouter();
  const { user, login, register, logout, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (user) {
    return (
      <View style={styles.container}>
        <Image
          source={require("../assets/mark-dark.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.title}>{user.name}</Text>
        <Text style={styles.muted}>
          {user.email}
          {user.username ? ` · @${user.username}` : ""}
        </Text>
        <Pressable
          style={[styles.btn, styles.btnDanger]}
          onPress={() => {
            void logout().then(() => router.back());
          }}
        >
          <Text style={styles.btnDangerText}>Çıkış yap</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Image
        source={require("../assets/mark-dark.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>
        {mode === "login" ? "Tekrar hoş geldin" : "Aramıza katıl"}
      </Text>
      <View style={styles.segment}>
        {(["login", "register"] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              setMode(m);
              setError(null);
            }}
            style={[styles.segItem, mode === m && styles.segItemOn]}
          >
            <Text style={[styles.segText, mode === m && styles.segTextOn]}>
              {m === "login" ? "Giriş yap" : "Kayıt ol"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.muted}>
        {mode === "login"
          ? "Favorilerini ve ST Sosyal’i kullanmaya devam et."
          : "18 yaş ve üzeri kullanıcılar kayıt olabilir."}
      </Text>

      {mode === "register" ? (
        <>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Ad Soyad"
            placeholderTextColor={colors.faint}
            style={styles.input}
          />
          <TextInput
            value={birthDate}
            onChangeText={setBirthDate}
            placeholder="Doğum tarihi (YYYY-AA-GG)"
            placeholderTextColor={colors.faint}
            style={styles.input}
            autoCapitalize="none"
          />
        </>
      ) : null}
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="E-posta"
        placeholderTextColor={colors.faint}
        style={styles.input}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Şifre"
        placeholderTextColor={colors.faint}
        style={styles.input}
      />

      {mode === "register" ? (
        <Pressable
          style={styles.termsRow}
          onPress={() => setAcceptedTerms((v) => !v)}
        >
          <View style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}>
            {acceptedTerms ? (
              <Ionicons name="checkmark" size={14} color={colors.onAccent} />
            ) : null}
          </View>
          <Text style={styles.termsText}>
            Kullanım koşulları ve gizlilik politikasını kabul ediyorum, 18+’yım.
          </Text>
        </Pressable>
      ) : null}

      {mode === "register" ? (
        <Pressable
          onPress={() =>
            void Linking.openURL(`${api.baseUrl}/yasal/kullanim-kosullari`)
          }
        >
          <Text style={styles.link}>Sözleşmeleri oku</Text>
        </Pressable>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.btn, styles.btnPrimary]}
        disabled={busy || (mode === "register" && !acceptedTerms)}
        onPress={() => {
          setBusy(true);
          setError(null);
          const run =
            mode === "login"
              ? login(email.trim(), password)
              : register(
                  name.trim(),
                  email.trim(),
                  password,
                  birthDate.trim(),
                );
          void run
            .then(() => router.back())
            .catch((e) =>
              setError(e instanceof Error ? e.message : "İşlem başarısız"),
            )
            .finally(() => setBusy(false));
        }}
      >
        <Text style={styles.btnPrimaryText}>
          {busy ? "…" : mode === "login" ? "Giriş yap" : "Hesap oluştur"}
        </Text>
      </Pressable>

      <Pressable
        onPress={() => setMode((m) => (m === "login" ? "register" : "login"))}
        style={{ marginTop: 16 }}
      >
        <Text style={styles.switch}>
          {mode === "login"
            ? "Hesabın yok mu? Kayıt ol"
            : "Zaten üye misin? Giriş yap"}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  container: { flexGrow: 1, padding: 22, paddingTop: 28, backgroundColor: colors.bg },
  logo: { width: 64, height: 64, marginBottom: 14, alignSelf: "center" },
  title: {
    marginTop: 4,
    fontSize: 30,
    fontWeight: "900",
    color: colors.ink,
    textAlign: "center",
    letterSpacing: -0.8,
  },
  segment: {
    flexDirection: "row",
    marginTop: 20,
    padding: 4,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: colors.line,
  },
  segItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: "center",
  },
  segItemOn: { backgroundColor: colors.surface3 },
  segText: { color: colors.muted, fontWeight: "700" },
  segTextOn: { color: colors.ink },
  muted: {
    marginTop: 14,
    color: colors.muted,
    marginBottom: 18,
    textAlign: "center",
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
    color: colors.ink,
    fontSize: 15,
  },
  termsRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    marginBottom: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { backgroundColor: colors.teal, borderColor: colors.teal },
  termsText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
  link: { color: colors.accentStrong, fontWeight: "700", marginBottom: 10, marginLeft: 4 },
  btn: {
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  btnPrimary: { backgroundColor: colors.white },
  btnPrimaryText: { color: colors.onAccent, fontWeight: "900", fontSize: 16 },
  btnDanger: {
    backgroundColor: colors.dangerSoft,
    marginTop: 24,
    borderWidth: 1,
    borderColor: "rgba(255,93,108,0.25)",
  },
  btnDangerText: { color: colors.danger, fontWeight: "800" },
  error: {
    color: "#FFB3BB",
    backgroundColor: colors.dangerSoft,
    borderRadius: 14,
    padding: 12,
    overflow: "hidden",
    marginBottom: 8,
    fontWeight: "600",
  },
  switch: { color: colors.muted, fontWeight: "700", textAlign: "center" },
});
