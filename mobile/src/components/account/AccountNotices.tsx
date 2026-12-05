import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import type { AuthUser } from "@/src/api/types";
import { colors, hexA, radius } from "@/src/theme";

function until(date: string | null) {
  if (!date) return null;
  const d = new Date(date);
  if (d.getTime() <= Date.now()) return null;
  return d.toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/** E-posta doğrulama ve moderasyon kısıtlaması uyarıları. */
export function AccountNotices({ user, onRefresh }: { user: AuthUser; onRefresh?: () => void }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState<string | null>(null);
  const r = user.restrictions;
  const lines: string[] = [];
  if (r) {
    const post = until(r.postBanUntil);
    const comment = until(r.commentBanUntil);
    const follow = until(r.followBanUntil);
    const dm = until(r.dmBanUntil);
    if (post) lines.push(`Gönderi ve hikaye paylaşımı ${post} tarihine kadar kapalı.`);
    if (comment) lines.push(`Yorum yapma ${comment} tarihine kadar kapalı.`);
    if (follow) lines.push(`Takip etme ${follow} tarihine kadar kapalı.`);
    if (dm) lines.push(`Mesaj gönderme ${dm} tarihine kadar kapalı.`);
  }
  const needsVerify = user.emailVerified === false;
  if (!needsVerify && lines.length === 0) return null;

  const resend = () => {
    setState("sending");
    api
      .resendVerification()
      .then((res) => {
        if (res.alreadyVerified) {
          onRefresh?.();
          setState("idle");
          return;
        }
        setState("sent");
        setMsg(`Doğrulama bağlantısı ${user.email} adresine gönderildi.`);
      })
      .catch((e) => {
        setState("error");
        setMsg(e instanceof Error ? e.message : "Gönderilemedi");
      });
  };

  return (
    <View style={{ gap: 10, marginTop: 14 }}>
      {needsVerify ? (
        <View style={[styles.box, styles.warn]}>
          <Feather name="mail" size={16} color={colors.warn} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>E-postanı doğrula</Text>
            <Text style={styles.copy}>
              {msg ??
                (user.verificationRequired
                  ? "Paylaşım yapmak, yorum yazmak ve mesaj göndermek için e-posta adresini doğrulaman gerekiyor."
                  : "Hesabının güvenliği için e-posta adresini doğrula.")}
            </Text>
            {state !== "sent" ? (
              <Pressable onPress={resend} disabled={state === "sending"} style={styles.btn}>
                <Text style={styles.btnText}>
                  {state === "sending" ? "Gönderiliyor…" : "Bağlantıyı tekrar gönder"}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
      {lines.length ? (
        <View style={[styles.box, styles.danger]}>
          <Feather name="alert-octagon" size={16} color={colors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Hesabında kısıtlama var</Text>
            {lines.map((l) => (
              <Text key={l} style={styles.copy}>
                {l}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  warn: { borderColor: hexA(colors.warn, 0.28), backgroundColor: hexA(colors.warn, 0.08) },
  danger: { borderColor: hexA(colors.danger, 0.25), backgroundColor: colors.dangerSoft },
  title: { fontSize: 14, fontWeight: "600", color: colors.ink },
  copy: { marginTop: 3, fontSize: 13, lineHeight: 18, color: colors.ink2 },
  btn: { marginTop: 8, alignSelf: "flex-start" },
  btnText: { fontSize: 13, fontWeight: "600", color: colors.accent },
});
