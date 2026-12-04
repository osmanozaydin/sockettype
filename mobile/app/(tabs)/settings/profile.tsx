import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { api, setToken } from "@/src/api/client";
import { SettingsScreen } from "@/src/components/SettingsScreen";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

export default function ProfileSettings() {
  const { user, setUserLocal } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) {
    return (
      <SettingsScreen>
        <Text style={styles.muted}>Giriş gerekli</Text>
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen>
      <Text style={styles.label}>Ad Soyad</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        style={styles.input}
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.muted}>{user.email}</Text>

      <Text style={[styles.label, { marginTop: 16 }]}>Mevcut şifre</Text>
      <TextInput
        value={currentPassword}
        onChangeText={setCurrentPassword}
        secureTextEntry
        style={styles.input}
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.label}>Yeni şifre</Text>
      <TextInput
        value={newPassword}
        onChangeText={setNewPassword}
        secureTextEntry
        style={styles.input}
        placeholderTextColor={colors.muted}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}

      <Pressable
        style={[styles.btn, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={() => {
          setBusy(true);
          setError(null);
          setMessage(null);
          void api
            .updateProfile({
              name: name.trim(),
              currentPassword: currentPassword || undefined,
              newPassword: newPassword || undefined,
            })
            .then(async (data) => {
              if (data.token) await setToken(data.token);
              setUserLocal(data.user);
              setCurrentPassword("");
              setNewPassword("");
              setMessage("Profil güncellendi");
            })
            .catch((e) =>
              setError(e instanceof Error ? e.message : "Kaydedilemedi"),
            )
            .finally(() => setBusy(false));
        }}
      >
        <Text style={styles.btnText}>{busy ? "Kaydediliyor…" : "Kaydet"}</Text>
      </Pressable>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontWeight: "600", marginBottom: 6 },
  muted: { color: colors.muted, marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: colors.elevated,
    color: colors.ink,
    marginBottom: 10,
  },
  btn: {
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: colors.white,
    paddingVertical: 14,
    alignItems: "center",
  },
  btnText: { color: colors.onAccent, fontWeight: "800" },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
  ok: {
    color: colors.accentStrong,
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
});
