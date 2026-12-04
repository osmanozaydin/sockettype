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
          source={require("../assets/logo-sm.png")}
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
        source={require("../assets/logo-sm.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>
        {mode === "login" ? "Giriş yap" : "Hesap oluştur"}
      </Text>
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
            placeholderTextColor={colors.muted}
            style={styles.input}
          />
          <TextInput
            value={birthDate}
            onChangeText={setBirthDate}
            placeholder="Doğum tarihi (YYYY-AA-GG)"
            placeholderTextColor={colors.muted}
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
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Şifre"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />

      {mode === "register" ? (
        <Pressable
          style={styles.termsRow}
          onPress={() => setAcceptedTerms((v) => !v)}
        >
          <View style={[styles.checkbox, acceptedTerms && styles.checkboxOn]} />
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
          {busy ? "…" : mode === "login" ? "Giriş" : "Kayıt ol"}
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
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { flexGrow: 1, padding: 20, backgroundColor: colors.bg },
  logo: { width: 180, height: 42, marginBottom: 12 },
  title: {
    marginTop: 8,
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
  },
  muted: { marginTop: 6, color: colors.muted, marginBottom: 18 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#fff",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
    color: colors.ink,
  },
  termsRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", marginBottom: 8 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: 2,
  },
  checkboxOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  termsText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  link: { color: colors.accent, fontWeight: "700", marginBottom: 10 },
  btn: {
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 6,
  },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: "#fff", fontWeight: "800" },
  btnDanger: { backgroundColor: "#FFF1EB", marginTop: 24 },
  btnDangerText: { color: colors.danger, fontWeight: "800" },
  error: { color: colors.danger, marginBottom: 8, fontWeight: "600" },
  switch: { color: colors.accentStrong, fontWeight: "700", textAlign: "center" },
});
