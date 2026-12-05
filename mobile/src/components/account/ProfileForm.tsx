import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { api, setToken } from "@/src/api/client";
import type { AuthUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { colors, radius } from "@/src/theme";
import { pickAndUploadAvatar } from "./pickAvatar";
import { UsernameInput } from "./UsernameInput";
import { useUsernameCheck } from "./useUsernameCheck";

/**
 * Tek profil formu. Ayarlar > Profil ve ST Sosyal > Profili düzenle aynı
 * bileşeni kullanır: fotoğraf, ad, kullanıcı adı, biyografi ve şifre.
 */
export function ProfileForm({
  onSaved,
}: {
  onSaved?: (user: AuthUser) => void;
}) {
  const { user, setUserLocal } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatarUrl ?? null);
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState<"save" | "avatar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const status = useUsernameCheck(username, user?.username);

  if (!user) return <Text style={styles.muted}>Giriş gerekli</Text>;

  async function changeAvatar() {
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
    if (status.state === "error") return setError(status.message);
    if (newPassword && !currentPassword) return setError("Mevcut şifreni gir");
    setBusy("save");
    setError(null);
    setMessage(null);
    try {
      const d = await api.updateProfile({
        name: name.trim(),
        username: username || undefined,
        bio: bio.trim(),
        avatarUrl,
        currentPassword: newPassword ? currentPassword : undefined,
        newPassword: newPassword || undefined,
      });
      if (d.token) await setToken(d.token);
      setUserLocal(d.user);
      setCurrentPassword("");
      setNewPassword("");
      setPwOpen(false);
      setMessage("Profil güncellendi");
      onSaved?.(d.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={{ gap: 16 }}>
      <View style={styles.avatarRow}>
        <Pressable onPress={() => void changeAvatar()} disabled={busy !== null}>
          <Avatar name={name || user.name} src={avatarUrl} size={76} />
          <View style={styles.cam}>
            {busy === "avatar" ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="camera" size={13} color="#fff" />
            )}
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.email} numberOfLines={1}>
            {user.email}
          </Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable style={styles.ghost} onPress={() => void changeAvatar()} disabled={busy !== null}>
              <Text style={styles.ghostText}>{avatarUrl ? "Değiştir" : "Fotoğraf ekle"}</Text>
            </Pressable>
            {avatarUrl ? (
              <Pressable style={styles.ghost} onPress={() => setAvatarUrl(null)}>
                <Text style={styles.ghostText}>Kaldır</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>

      <Field label="Ad soyad">
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={80}
          autoComplete="name"
          style={styles.field}
          placeholderTextColor={colors.faint}
        />
      </Field>

      <Field label="Kullanıcı adı">
        <UsernameInput value={username} onChange={setUsername} status={status} />
      </Field>

      <Field label="Biyografi" hint={`${bio.length}/160`}>
        <TextInput
          value={bio}
          onChangeText={setBio}
          maxLength={160}
          multiline
          placeholder="Hangi aracı kullanıyorsun, nerelere gidiyorsun?"
          placeholderTextColor={colors.faint}
          style={[styles.field, { minHeight: 84, paddingTop: 11, textAlignVertical: "top" }]}
        />
      </Field>

      {pwOpen ? (
        <View style={styles.pwBox}>
          <Text style={styles.pwTitle}>Şifre değiştir</Text>
          <TextInput
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="Mevcut şifre"
            placeholderTextColor={colors.faint}
            autoComplete="current-password"
            style={styles.field}
          />
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Yeni şifre (en az 6 karakter)"
            placeholderTextColor={colors.faint}
            autoComplete="new-password"
            style={styles.field}
          />
        </View>
      ) : (
        <Pressable style={styles.pwToggle} onPress={() => setPwOpen(true)}>
          <Feather name="key" size={14} color={colors.ink2} />
          <Text style={styles.pwToggleText}>Şifreyi değiştir</Text>
        </Pressable>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}

      <Pressable
        style={[styles.btn, (busy !== null || status.state === "checking") && { opacity: 0.6 }]}
        disabled={busy !== null || status.state === "checking"}
        onPress={() => void save()}
      >
        {busy === "save" ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Text style={styles.btnText}>Kaydet</Text>
        )}
      </Pressable>
    </View>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View>
      <View style={styles.fieldHead}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  muted: { color: colors.muted },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  cam: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.social,
    borderWidth: 2,
    borderColor: colors.bg,
  },
  email: { color: colors.muted, fontSize: 13 },
  ghost: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm + 1,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    justifyContent: "center",
  },
  ghostText: { fontSize: 13, fontWeight: "500", color: colors.ink },
  fieldHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  fieldHint: { fontSize: 12, color: colors.faint },
  field: {
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontSize: 15,
  },
  pwBox: {
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.tint,
  },
  pwTitle: { fontSize: 13, fontWeight: "600", color: colors.ink2 },
  pwToggle: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start" },
  pwToggleText: { fontSize: 14, fontWeight: "500", color: colors.ink2 },
  btn: {
    borderRadius: radius.md,
    backgroundColor: colors.ink,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: { color: colors.onAccent, fontWeight: "600", fontSize: 15 },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
  ok: {
    color: colors.accentStrong,
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    overflow: "hidden",
  },
});
