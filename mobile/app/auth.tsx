import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

export default function AuthScreen() {
  const router = useRouter();
  const { user, login, register, logout, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        <Text style={styles.muted}>{user.email}</Text>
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
    <View style={styles.container}>
      <Image
        source={require("../assets/logo-sm.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>
        {mode === "login" ? "Giriş yap" : "Hesap oluştur"}
      </Text>
      <Text style={styles.muted}>
        Favorilerini kaydetmek için üye ol.
      </Text>

      {mode === "register" ? (
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Ad Soyad"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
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

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable
        style={[styles.btn, styles.btnPrimary]}
        disabled={busy}
        onPress={() => {
          setBusy(true);
          setError(null);
          const run =
            mode === "login"
              ? login(email.trim(), password)
              : register(name.trim(), email.trim(), password);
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
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  container: { flex: 1, padding: 20, backgroundColor: colors.bg },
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
