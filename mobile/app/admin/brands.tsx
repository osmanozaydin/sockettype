import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { adminApi } from "@/src/api/admin";
import { AdminGate, AdminScroll, Btn, Card, Empty, Field, Intro, Loading, Meta, Notice, useAdminData } from "@/src/components/admin/ui";
import { colors } from "@/src/theme";

export default function AdminBrands() {
  return (
    <AdminGate>
      <Brands />
    </AdminGate>
  );
}

function Brands() {
  const { data, refreshing, refresh, reload, error } = useAdminData(() => adminApi.brands());
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const sync = async () => {
    setBusy(true);
    try {
      const d = await adminApi.syncBrands();
      setMessage({ text: `Senkron tamam: ${d.total} firma`, ok: true });
      await reload();
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : "Senkron başarısız", ok: false });
    } finally {
      setBusy(false);
    }
  };

  const q = query.trim().toLocaleLowerCase("tr-TR");
  const brands = data?.brands.filter((b) => !q || b.name.toLocaleLowerCase("tr-TR").includes(q));

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>EPDK verisindeki şarj firmaları ve kullanıcıların favori sayıları.</Intro>
      <Btn label={busy ? "Senkronlanıyor…" : "EPDK'dan senkronla"} icon="refresh-cw" variant="primary" small={false} disabled={busy} onPress={() => void sync()} />
      <Notice text={message?.text ?? error} error={message ? !message.ok : Boolean(error)} />
      <Field placeholder="Firma ara" value={query} onChangeText={setQuery} />
      {!data ? <Loading /> : null}
      {brands?.length ? (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {brands.map((b, i) => (
            <View key={b.id} style={[s.row, i > 0 && s.divider]}>
              <Text style={s.name} numberOfLines={1}>
                {b.name}
              </Text>
              <Meta>{b.favoriteCount} favori</Meta>
            </View>
          ))}
        </Card>
      ) : null}
      {brands && !brands.length ? <Empty text="Firma yok." /> : null}
    </AdminScroll>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.line },
  name: { flex: 1, fontSize: 14, fontWeight: "500", color: colors.ink },
});
