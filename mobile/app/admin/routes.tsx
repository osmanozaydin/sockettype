import { StyleSheet, Text } from "react-native";
import { adminApi } from "@/src/api/admin";
import { AdminGate, AdminScroll, Card, Empty, Intro, Loading, Meta, Notice, fmtDate, useAdminData } from "@/src/components/admin/ui";
import { colors } from "@/src/theme";

export default function AdminRoutes() {
  return (
    <AdminGate>
      <Routes />
    </AdminGate>
  );
}

function Routes() {
  const { data, refreshing, refresh, error } = useAdminData(() => adminApi.routes());
  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Kullanıcıların kaydettiği rotalar.</Intro>
      <Notice text={error} error />
      {!data ? <Loading /> : null}
      {data?.routes.map((r) => (
        <Card key={r.id} style={{ gap: 4 }}>
          <Text style={s.title}>{r.title}</Text>
          <Text style={s.path}>
            {r.originLabel} → {r.destinationLabel}
          </Text>
          <Meta>
            {r.user.name} · {r.user.email} · {fmtDate(r.createdAt)}
          </Meta>
        </Card>
      ))}
      {data && !data.routes.length ? <Empty text="Kayıtlı rota yok." /> : null}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  title: { fontSize: 15, fontWeight: "600", color: colors.ink },
  path: { fontSize: 13, color: colors.ink2 },
});
