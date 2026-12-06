import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { adminApi, type AdminLlmLog } from "@/src/api/admin";
import { AdminGate, AdminScroll, Badge, Card, Chips, Empty, Intro, Loading, Meta, Notice, SectionTitle, fmtDate, useAdminData } from "@/src/components/admin/ui";
import { colors, mono, radius } from "@/src/theme";

const KINDS = [
  ["", "Tümü"],
  ["chat", "Chat"],
  ["systemone", "SystemOne"],
] as const;

function pretty(raw: string | null) {
  if (!raw) return "—";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export default function AdminLlmLogs() {
  return (
    <AdminGate>
      <Logs />
    </AdminGate>
  );
}

function Logs() {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("");
  const { data, refreshing, refresh, error } = useAdminData(() => adminApi.llmLogs(kind), [kind]);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <AdminScroll refreshing={refreshing} onRefresh={refresh}>
      <Intro>Asistanın model istekleri. Ayrıntı için bir kayda dokun.</Intro>
      <Chips items={KINDS} value={kind} onChange={setKind} />
      <Notice text={error} error />
      {!data ? <Loading /> : null}
      {data?.logs.map((l) => (
        <LogCard key={l.id} log={l} open={openId === l.id} onToggle={() => setOpenId(openId === l.id ? null : l.id)} />
      ))}
      {data && !data.logs.length ? <Empty text="Kayıt yok." /> : null}
    </AdminScroll>
  );
}

function LogCard({ log, open, onToggle }: { log: AdminLlmLog; open: boolean; onToggle: () => void }) {
  return (
    <Card>
      <Pressable onPress={onToggle} style={{ gap: 6 }}>
        <View style={s.head}>
          <Badge tone={log.status === "ok" ? "teal" : "danger"}>{log.status}</Badge>
          <Badge>{log.kind}</Badge>
          <Text style={s.model} numberOfLines={1}>
            {log.provider} · {log.model}
          </Text>
        </View>
        <Meta>
          {fmtDate(log.createdAt)} · {log.durationMs} ms{log.user ? ` · ${log.user.email}` : ""}
        </Meta>
        {log.error ? <Text style={s.error}>{log.error}</Text> : null}
      </Pressable>
      {open ? (
        <View style={{ gap: 6 }}>
          <SectionTitle>İstek</SectionTitle>
          <Code text={pretty(log.requestJson)} />
          <SectionTitle>Yanıt</SectionTitle>
          <Code text={pretty(log.responseJson)} />
        </View>
      ) : null}
    </Card>
  );
}

function Code({ text }: { text: string }) {
  return (
    <ScrollView style={s.code} nestedScrollEnabled>
      <ScrollView horizontal nestedScrollEnabled>
        <Text selectable style={s.codeText}>
          {text.length > 20000 ? `${text.slice(0, 20000)}\n…` : text}
        </Text>
      </ScrollView>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 6 },
  model: { flex: 1, fontSize: 13, fontWeight: "600", color: colors.ink },
  error: { fontSize: 12.5, color: colors.danger },
  code: { maxHeight: 320, borderRadius: radius.md, backgroundColor: colors.sunken, padding: 10 },
  codeText: { fontFamily: mono, fontSize: 11, lineHeight: 15, color: colors.ink },
});
