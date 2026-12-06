import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { adminApi } from "@/src/api/admin";
import {
  AdminGate,
  AdminScroll,
  Badge,
  Btn,
  Card,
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
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

export default function AdminUsers() {
  return (
    <AdminGate>
      <Users />
    </AdminGate>
  );
}

function Users() {
  const { user: me } = useAuth();
  const { data, refreshing, refresh, reload, error } = useAdminData(() => adminApi.users());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const setRole = async (userId: string, role: "USER" | "ADMIN") => {
    setBusy(userId);
    try {
      await adminApi.setRole(userId, role);
      setMessage({ text: "Rol güncellendi", ok: true });
      await reload();
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Güncellenemedi", ok: false });
    } finally {
      setBusy(null);
    }
  };

  const q = query.trim().toLocaleLowerCase("tr-TR");
  const users = data?.users.filter(
    (u) => !q || u.email.toLocaleLowerCase("tr-TR").includes(q) || u.name.toLocaleLowerCase("tr-TR").includes(q),
  );

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>
        Tüm hesaplar ve rolleri. Ban, yasak ve hesap silme gibi yaptırımlar için Şikayetler veya ST Sosyal → Kullanıcılar
        bölümünü kullan.
      </Intro>
      <Field placeholder="Ara: isim veya e-posta" value={query} onChangeText={setQuery} autoCapitalize="none" />
      <Notice text={message?.text ?? error} error={message ? !message.ok : Boolean(error)} />
      {!data ? <Loading /> : null}
      {users ? <Text style={s.count}>{users.length} kullanıcı</Text> : null}
      {users?.map((u) => {
        const admin = u.role === "ADMIN";
        const self = u.id === me?.id;
        return (
          <Card key={u.id}>
            <View style={s.head}>
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>
                  {u.name || "—"}
                </Text>
                <Meta>{u.email}</Meta>
              </View>
              <Badge tone={admin ? "danger" : "muted"}>{u.role}</Badge>
            </View>
            <Meta>
              {u._count.vehicles} araç · {u._count.favorites} favori · {u._count.favoriteBrands} firma ·{" "}
              {u._count.savedRoutes} rota · {fmtDate(u.createdAt)}
            </Meta>
            {!self ? (
              <View style={{ flexDirection: "row" }}>
                <Btn
                  label={admin ? "USER yap" : "ADMIN yap"}
                  variant={admin ? "danger" : "ghost"}
                  disabled={busy === u.id}
                  onPress={() =>
                    confirmThen(
                      admin ? "Admin yetkisi alınsın mı?" : "Admin yapılsın mı?",
                      `${u.email} ${admin ? "artık yönetici olmayacak." : "tüm admin işlemlerini yapabilecek."}`,
                      () => void setRole(u.id, admin ? "USER" : "ADMIN"),
                      admin,
                    )
                  }
                />
              </View>
            ) : null}
          </Card>
        );
      })}
      {users && !users.length ? <Empty text="Kullanıcı bulunamadı." /> : null}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  count: { fontSize: 12.5, color: colors.muted, marginLeft: 4 },
});
