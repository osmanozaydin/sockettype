import { Feather } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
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
import type { AuthUser } from "@/src/api/types";
import { pickAndUploadAvatar } from "@/src/components/account/pickAvatar";
import { UsernameInput } from "@/src/components/account/UsernameInput";
import { useUsernameCheck } from "@/src/components/account/useUsernameCheck";
import { Avatar } from "@/src/components/social/Avatar";

/** "15081990" / "15.08.1990" → "1990-08-15" */
function toIsoDate(input: string) {
  const m = input.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : input;
}

/** Yazarken GG.AA.YYYY biçimine noktaları ekler. */
function formatBirth(input: string) {
  const d = input.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}`;
}

export default function AuthScreen() {
  const router = useRouter();
  const { user, login, register, logout, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  /** Kayıttan hemen sonra profil tamamlama adımı */
  const [created, setCreated] = useState<AuthUser | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const usernameTouched = useRef(false);
  const usernameStatus = useUsernameCheck(username);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ad yazılırken kullanıcı adı öner (kullanıcı elle değiştirmediyse)
  useEffect(() => {
    if (mode !== "register" || usernameTouched.current || name.trim().length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .checkUsername("", name.trim())
        .then((d) => {
          if (!cancelled && !usernameTouched.current && d.suggestion) setUsername(d.suggestion);
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [name, mode]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  if (created) {
    return <CompleteProfile user={created} onDone={() => router.back()} />;
  }

  if (user) {
    return (
      <View style={styles.container}>
        <Image
          source={require("../assets/mark-relay.png")}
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
        source={require("../assets/mark-relay.png")}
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
          <View style={{ marginBottom: 10 }}>
            <UsernameInput
              value={username}
              onChange={(v) => {
                usernameTouched.current = true;
                setUsername(v);
              }}
              status={usernameStatus}
              inputStyle={{ minHeight: 50 }}
            />
          </View>
          <TextInput
            value={birthDate}
            onChangeText={(v) => setBirthDate(formatBirth(v))}
            placeholder="Doğum tarihi (GG.AA.YYYY)"
            placeholderTextColor={colors.faint}
            style={styles.input}
            keyboardType="number-pad"
            maxLength={10}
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
      {mode === "login" ? (
        <Pressable
          onPress={() =>
            router.push({ pathname: "/forgot-password", params: { email: email.trim() } } as never)
          }
          style={{ alignSelf: "flex-end" }}
          hitSlop={6}
        >
          <Text style={styles.link}>Şifremi unuttum</Text>
        </Pressable>
      ) : null}

      {mode === "register" ? (
        <Pressable
          style={styles.termsRow}
          onPress={() => setAcceptedTerms((v) => !v)}
        >
          <View style={[styles.checkbox, acceptedTerms && styles.checkboxOn]}>
            {acceptedTerms ? (
              <Feather name="check" size={14} color={colors.onAccent} />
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
        disabled={
          busy ||
          (mode === "register" &&
            (!acceptedTerms || usernameStatus.state === "checking" || username.length < 3))
        }
        onPress={() => {
          if (mode === "register" && usernameStatus.state === "error") {
            setError(usernameStatus.message);
            return;
          }
          setBusy(true);
          setError(null);
          const run =
            mode === "login"
              ? login(email.trim(), password).then(() => router.back())
              : register({
                  name: name.trim(),
                  username,
                  email: email.trim(),
                  password,
                  birthDate: toIsoDate(birthDate.trim()),
                }).then((u) => setCreated(u));
          void run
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

/** Kayıt sonrası: profil fotoğrafı ve biyografi (atlanabilir). */
function CompleteProfile({ user, onDone }: { user: AuthUser; onDone: () => void }) {
  const { setUserLocal } = useAuth();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState<"avatar" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick() {
    setBusy("avatar");
    setError(null);
    try {
      const url = await pickAndUploadAvatar();
      if (url) setAvatarUrl(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yükleme başarısız");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!avatarUrl && !bio.trim()) return onDone();
    setBusy("save");
    setError(null);
    try {
      const d = await api.updateProfile({ bio: bio.trim(), avatarUrl });
      setUserLocal(d.user);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Text style={styles.welcome}>Hoş geldin @{user.username}</Text>
      <Text style={styles.title}>Profilini tamamla</Text>
      <Text style={styles.muted}>
        ST Sosyal’de seni böyle görecekler. Sonra Ayarlar &gt; Profil’den değiştirebilirsin.
      </Text>
      {user.emailVerified === false ? (
        <View style={styles.verifyNote}>
          <Feather name="mail" size={15} color={colors.accent} />
          <Text style={styles.verifyText}>
            {user.email} adresine bir doğrulama bağlantısı gönderdik. Gelen kutunu kontrol et.
          </Text>
        </View>
      ) : null}
      <Pressable style={{ alignSelf: "center" }} onPress={() => void pick()} disabled={busy !== null}>
        <Avatar name={user.name} src={avatarUrl} size={104} />
        <View style={styles.camBadge}>
          {busy === "avatar" ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Feather name="camera" size={15} color="#fff" />
          )}
        </View>
      </Pressable>
      <Text style={styles.bioLabel}>Biyografi · {bio.length}/160</Text>
      <TextInput
        value={bio}
        onChangeText={setBio}
        maxLength={160}
        multiline
        placeholder="Hangi aracı kullanıyorsun, nerelere gidiyorsun?"
        placeholderTextColor={colors.faint}
        style={[styles.input, { minHeight: 96, textAlignVertical: "top" }]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={[styles.btn, styles.btnPrimary, busy !== null && { opacity: 0.6 }]}
        disabled={busy !== null}
        onPress={() => void save()}
      >
        <Text style={styles.btnPrimaryText}>{busy === "save" ? "…" : "Devam et"}</Text>
      </Pressable>
      <Pressable onPress={onDone} style={{ marginTop: 16 }}>
        <Text style={styles.switch}>Şimdilik atla</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  verifyNote: {
    flexDirection: "row",
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  verifyText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  welcome: {
    textAlign: "center",
    color: colors.social,
    fontWeight: "700",
    fontSize: 13,
    marginTop: 12,
  },
  camBadge: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.social,
    borderWidth: 3,
    borderColor: colors.bg,
  },
  bioLabel: { marginTop: 22, marginBottom: 6, color: colors.muted, fontWeight: "600", fontSize: 13 },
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
    fontWeight: "600",
    color: colors.ink,
    textAlign: "center",
    letterSpacing: -0.8,
  },
  segment: {
    flexDirection: "row",
    marginTop: 20,
    padding: 4,
    borderRadius: 18,
    backgroundColor: colors.tint,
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
    backgroundColor: colors.tint,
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
    backgroundColor: colors.tint,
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
  btnPrimary: { backgroundColor: colors.ink },
  btnPrimaryText: { color: colors.onAccent, fontWeight: "600", fontSize: 16 },
  btnDanger: {
    backgroundColor: colors.dangerSoft,
    marginTop: 24,
    borderWidth: 1,
    borderColor: "rgba(207,61,54,0.22)",
  },
  btnDangerText: { color: colors.danger, fontWeight: "600" },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 14,
    padding: 12,
    overflow: "hidden",
    marginBottom: 8,
    fontWeight: "600",
  },
  switch: { color: colors.muted, fontWeight: "700", textAlign: "center" },
});
