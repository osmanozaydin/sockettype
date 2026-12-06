import { useState } from "react";
import { Text, View } from "react-native";
import { adminApi, type Restrictions } from "@/src/api/admin";
import { colors } from "@/src/theme";
import { Badge, Btn, BtnRow, Chips, Field, confirmThen } from "./ui";

export const KINDS = [
  ["post", "Paylaşım", "postBanUntil"],
  ["comment", "Yorum", "commentBanUntil"],
  ["follow", "Takip", "followBanUntil"],
  ["dm", "Mesaj", "dmBanUntil"],
] as const;

export const DAY_OPTIONS = [1, 3, 7, 14, 30, 90] as const;
export const DAY_CHIPS = DAY_OPTIONS.map((d) => [d, `${d} gün`] as const);

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Aktif yaptırımlar rozet olarak. */
export function RestrictionBadges({ r }: { r: Restrictions }) {
  const items: string[] = [];
  if (r.banned) items.push("Kalıcı ban");
  if (r.bannedUntil) items.push(`Askıda · ${fmt(r.bannedUntil)}`);
  for (const [, label, field] of KINDS) {
    const v = r[field];
    if (v) items.push(`${label} yasağı · ${fmt(v)}`);
  }
  if (!items.length) return <Text style={{ fontSize: 12, color: colors.muted }}>Kısıt yok</Text>;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
      {items.map((t) => (
        <Badge key={t} tone="danger">
          {t}
        </Badge>
      ))}
    </View>
  );
}

/** Bir kullanıcıya doğrudan yaptırım paneli (web'deki UserModeration ile aynı işlemler). */
export function UserModeration({
  userId,
  isAdmin,
  restrictions,
  onDone,
}: {
  userId: string;
  isAdmin?: boolean;
  restrictions: Restrictions;
  onDone: (message: string, ok: boolean) => void;
}) {
  const [days, setDays] = useState<number>(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      await adminApi.moderate({ userId, reason: reason || undefined, ...body });
      onDone("İşlem uygulandı", true);
    } catch (e) {
      onDone(e instanceof Error ? e.message : "İşlem başarısız", false);
    } finally {
      setBusy(false);
    }
  };
  const ask = (text: string, body: Record<string, unknown>) => confirmThen("Emin misin?", text, () => void act(body));

  if (isAdmin) return <Text style={{ fontSize: 12, color: colors.muted }}>Admin hesaplarına yaptırım uygulanamaz.</Text>;

  const hasLimits = restrictions.bannedUntil || KINDS.some(([, , f]) => restrictions[f]);

  return (
    <View style={{ gap: 10 }}>
      <Field placeholder="Gerekçe (kullanıcıya bildirilir)" value={reason} onChangeText={setReason} />
      <Chips items={DAY_CHIPS} value={days} onChange={setDays} />
      <BtnRow>
        <Btn label={`${days} gün askıya al`} variant="danger" disabled={busy} onPress={() => void act({ action: "ban", days })} />
        {KINDS.map(([kind, label]) => (
          <Btn key={kind} label={`${label} yasağı`} disabled={busy} onPress={() => void act({ action: "restrict", kind, days })} />
        ))}
        <Btn label="Uyar" disabled={busy} onPress={() => void act({ action: "warn" })} />
      </BtnRow>
      <BtnRow>
        {restrictions.banned || restrictions.bannedUntil ? (
          <Btn label="Banı kaldır" variant="teal" disabled={busy} onPress={() => void act({ action: "unban" })} />
        ) : (
          <Btn
            label="Kalıcı banla"
            variant="danger"
            disabled={busy}
            onPress={() => ask("Hesap kalıcı olarak banlanacak.", { action: "ban", days: null })}
          />
        )}
        {hasLimits ? (
          <Btn label="Yasakları kaldır" variant="teal" disabled={busy} onPress={() => void act({ action: "unrestrict" })} />
        ) : null}
        <Btn
          label="İçeriklerini sil"
          variant="danger"
          disabled={busy}
          onPress={() => ask("Kullanıcının tüm gönderi, hikaye ve yorumları silinecek.", { action: "delete_content" })}
        />
        <Btn
          label="Hesabı sil"
          variant="solidDanger"
          disabled={busy}
          onPress={() =>
            ask("Kullanıcı hesabı ve tüm verileri KALICI olarak silinecek. Geri alınamaz.", { action: "delete_user" })
          }
        />
      </BtnRow>
    </View>
  );
}
