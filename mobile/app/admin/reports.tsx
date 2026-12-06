import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { adminApi, type ReportGroup, type ReportStatus } from "@/src/api/admin";
import { DAY_CHIPS, KINDS, RestrictionBadges, UserModeration } from "@/src/components/admin/UserModeration";
import {
  AdminGate,
  AdminScroll,
  Badge,
  Btn,
  BtnRow,
  Card,
  Chips,
  Empty,
  Field,
  Intro,
  Loading,
  Meta,
  Notice,
  confirmThen,
  fmtDate,
  useAdminData,
} from "@/src/components/admin/ui";
import { colors, radius } from "@/src/theme";

const TYPE_LABEL: Record<string, string> = {
  post: "Gönderi",
  comment: "Yorum",
  story: "Hikaye",
  user: "Profil",
  station_comment: "İstasyon yorumu",
  message: "Mesaj",
};

const REASON_LABEL: Record<string, string> = {
  spam: "Spam",
  harassment: "Taciz / zorbalık",
  hate: "Nefret söylemi",
  sexual: "Cinsel içerik",
  violence: "Şiddet",
  misinformation: "Yanlış bilgi",
  impersonation: "Taklit hesap",
  other: "Diğer",
};

const STATUSES = [
  ["open", "Açık"],
  ["resolved", "Çözüldü"],
  ["dismissed", "Reddedildi"],
  ["all", "Tümü"],
] as const;

export default function AdminReports() {
  return (
    <AdminGate>
      <Reports />
    </AdminGate>
  );
}

function Reports() {
  const [status, setStatus] = useState<ReportStatus>("open");
  const { data, refreshing, refresh, reload, error } = useAdminData(() => adminApi.reports(status), [status]);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const counts = data?.counts ?? {};
  const chips = STATUSES.map(([id, label]) => [id, id !== "all" && counts[id] ? `${label} (${counts[id]})` : label] as const);

  const done = (text: string, ok: boolean) => {
    setMessage({ text, ok });
    if (ok) void reload();
  };

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Kullanıcıların bildirdiği içerikler. Aynı içerik için gelen şikayetler birlikte gösterilir.</Intro>
      <Chips items={chips} value={status} onChange={setStatus} />
      <Notice text={message?.text ?? error} error={message ? !message.ok : Boolean(error)} />
      {!data ? <Loading /> : null}
      {data && !data.groups.length ? <Empty text="Bu durumda şikayet yok." /> : null}
      {data?.groups.map((g) => <GroupCard key={g.key} g={g} onDone={done} />)}
    </AdminScroll>
  );
}

function GroupCard({ g, onDone }: { g: ReportGroup; onDone: (text: string, ok: boolean) => void }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [days, setDays] = useState<number>(7);
  const [busy, setBusy] = useState(false);
  const [showUser, setShowUser] = useState(false);

  const snap = g.snapshot ?? {};
  const snapText = [snap.text, snap.decryptedByReporter, snap.bio].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0,
  );
  const snapImg = typeof snap.imageUrl === "string" ? snap.imageUrl : null;
  const open = g.status === "open";
  const withContent = g.contentExists && g.targetType !== "user";
  const tu = g.targetUser;

  const resolve = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const d = await adminApi.resolveReports({ reportIds: g.reports.map((r) => r.id), note: note || undefined, ...body });
      onDone(`Tamam: ${d.resolution ?? "güncellendi"}`, true);
    } catch (e) {
      onDone(e instanceof Error ? e.message : "İşlem başarısız", false);
    } finally {
      setBusy(false);
    }
  };
  const ask = (text: string, body: Record<string, unknown>) => confirmThen("Emin misin?", text, () => void resolve(body));

  return (
    <Card>
      <View style={s.head}>
        <Badge tone="blue">{TYPE_LABEL[g.targetType] ?? g.targetType}</Badge>
        <Badge tone="danger">{`${g.reports.length} şikayet`}</Badge>
        {g.reasons.map((r) => (
          <Badge key={r} tone="warn">
            {REASON_LABEL[r] ?? r}
          </Badge>
        ))}
        {!g.contentExists ? <Badge>İçerik artık yok</Badge> : null}
      </View>
      <Meta>{fmtDate(g.lastAt)}</Meta>

      <View style={s.snapshot}>
        <Text style={s.snapText}>{snapText || (g.targetType === "user" ? "Profil şikayeti" : "Metin yok")}</Text>
        {snapImg ? <Image alt="" source={{ uri: snapImg }} style={s.snapImg} resizeMode="cover" /> : null}
        {g.targetType === "post" && g.contentExists ? (
          <Pressable onPress={() => router.push(`/post/${g.targetId}` as never)}>
            <Text style={s.link}>Gönderiyi aç</Text>
          </Pressable>
        ) : null}
        {g.targetType === "message" ? (
          <Meta>Mesaj metni, şikayet eden kullanıcının cihazında çözülüp iletilmiştir.</Meta>
        ) : null}
      </View>

      <View style={{ gap: 4 }}>
        {g.reports.map((r) => (
          <View key={r.id}>
            <Meta>
              @{r.reporter.username || r.reporter.name} · {REASON_LABEL[r.reason] ?? r.reason} · {fmtDate(r.createdAt)}
            </Meta>
            {r.details ? <Text style={s.details}>“{r.details}”</Text> : null}
          </View>
        ))}
      </View>

      {tu ? (
        <View style={s.user}>
          <Pressable onPress={() => tu.username && router.push(`/user/${tu.username}` as never)}>
            <Text style={s.userName}>
              {tu.name} <Text style={s.userHandle}>@{tu.username}</Text>
            </Text>
          </Pressable>
          <Meta>
            {tu.email} · {tu.postCount} gönderi · {tu.reportCount} şikayet
          </Meta>
          <RestrictionBadges r={tu.restrictions} />
          {tu.banReason ? <Meta>Ban gerekçesi: {tu.banReason}</Meta> : null}
        </View>
      ) : null}

      {open ? (
        <View style={{ gap: 10 }}>
          <Field placeholder="Not (kullanıcıya iletilir, isteğe bağlı)" value={note} onChangeText={setNote} />
          <BtnRow>
            <Btn label="Reddet" disabled={busy} onPress={() => void resolve({ action: "dismiss" })} />
            {withContent ? (
              <Btn label="İçeriği sil" variant="danger" disabled={busy} onPress={() => void resolve({ action: "delete_content" })} />
            ) : null}
            {tu && tu.role !== "ADMIN" ? (
              <Btn
                label={withContent ? "Uyar + içeriği sil" : "Uyar"}
                disabled={busy}
                onPress={() => void resolve({ action: "warn", alsoDeleteContent: withContent })}
              />
            ) : null}
          </BtnRow>
          {tu && tu.role !== "ADMIN" ? (
            <>
              <Chips items={DAY_CHIPS} value={days} onChange={setDays} />
              <BtnRow>
                {KINDS.map(([kind, label]) => (
                  <Btn
                    key={kind}
                    label={`${label} yasağı (${days}g)`}
                    disabled={busy}
                    onPress={() => void resolve({ action: "restrict", kind, days, alsoDeleteContent: withContent })}
                  />
                ))}
                <Btn
                  label={`${days} gün askıya al`}
                  variant="danger"
                  disabled={busy}
                  onPress={() => void resolve({ action: "ban", days, alsoDeleteContent: withContent })}
                />
                <Btn
                  label="Kalıcı banla"
                  variant="danger"
                  disabled={busy}
                  onPress={() => ask("Hesap kalıcı olarak banlanacak.", { action: "ban", days: null, alsoDeleteContent: withContent })}
                />
                <Btn
                  label="Hesabı sil"
                  variant="solidDanger"
                  disabled={busy}
                  onPress={() => ask("Kullanıcı ve tüm verileri KALICI olarak silinecek. Geri alınamaz.", { action: "delete_user" })}
                />
              </BtnRow>
            </>
          ) : null}
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Meta>
            Sonuç: <Text style={{ color: colors.teal, fontWeight: "700" }}>{g.resolution ?? g.status}</Text>
          </Meta>
          <BtnRow>
            <Btn label="Yeniden aç" disabled={busy} onPress={() => void resolve({ action: "reopen" })} />
          </BtnRow>
        </View>
      )}

      {tu && tu.role !== "ADMIN" ? (
        <View style={{ gap: 8 }}>
          <Pressable onPress={() => setShowUser((v) => !v)}>
            <Text style={s.link}>{showUser ? "Kullanıcı yaptırımlarını gizle" : "Kullanıcıya doğrudan yaptırım…"}</Text>
          </Pressable>
          {showUser ? <UserModeration userId={tu.id} restrictions={tu.restrictions} onDone={onDone} /> : null}
        </View>
      ) : null}
    </Card>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  snapshot: { gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: colors.sunken },
  snapText: { fontSize: 14, lineHeight: 20, color: colors.ink },
  snapImg: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.sm, backgroundColor: colors.surface3 },
  link: { fontSize: 13, fontWeight: "600", color: colors.accent },
  details: { marginTop: 2, fontSize: 13, color: colors.ink },
  user: { gap: 5, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line },
  userName: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  userHandle: { fontWeight: "400", color: colors.muted },
});
