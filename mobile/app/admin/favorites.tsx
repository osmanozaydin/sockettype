import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { adminApi } from "@/src/api/admin";
import { AdminGate, AdminScroll, Card, Chips, Empty, Intro, Loading, Meta, Notice, fmtDate, useAdminData } from "@/src/components/admin/ui";
import { colors } from "@/src/theme";

export default function AdminFavorites() {
  return (
    <AdminGate>
      <Favorites />
    </AdminGate>
  );
}

function Favorites() {
  const { data, refreshing, refresh, error } = useAdminData(() => adminApi.favorites());
  const [tab, setTab] = useState<"stations" | "brands">("stations");
  const rows =
    tab === "stations"
      ? data?.stationFavorites.map((f) => ({ id: f.id, title: `İstasyon #${f.stationId}`, user: f.user, at: f.createdAt }))
      : data?.brandFavorites.map((f) => ({ id: f.id, title: f.brand.name, user: f.user, at: f.createdAt }));

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Kullanıcıların favoriye eklediği istasyonlar ve şarj firmaları.</Intro>
      <Chips
        items={[
          ["stations", `İstasyonlar${data ? ` (${data.stationFavorites.length})` : ""}`],
          ["brands", `Firmalar${data ? ` (${data.brandFavorites.length})` : ""}`],
        ]}
        value={tab}
        onChange={setTab}
      />
      <Notice text={error} error />
      {!data ? <Loading /> : null}
      {rows?.length ? (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {rows.map((r, i) => (
            <View key={r.id} style={[s.row, i > 0 && s.divider]}>
              <Text style={s.title}>{r.title}</Text>
              <Meta>
                {r.user.name} · {r.user.email} · {fmtDate(r.at)}
              </Meta>
            </View>
          ))}
        </Card>
      ) : null}
      {rows && !rows.length ? <Empty text="Kayıt yok." /> : null}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  row: { gap: 2, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  title: { fontSize: 14, fontWeight: "600", color: colors.ink },
});
