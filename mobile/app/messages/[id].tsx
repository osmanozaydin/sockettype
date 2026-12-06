import { Feather } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { DmDevice, DmRawMessage, SocialUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { useCall } from "@/src/context/CallContext";
import { confirmBlock, showOptions } from "@/src/lib/actions";
import { describeCall, type CallLog } from "@/src/lib/call-format";
import { decrypt, ensureDevice, safetyNumber, sendEncrypted, type DeviceKey } from "@/src/lib/e2e";
import { startReport } from "@/src/lib/report";
import { colors, radius } from "@/src/theme";

type Message = {
  id: string;
  senderId: string;
  createdAt: string;
  text: string | null;
  pending?: boolean;
  /** Sohbet akışına karışan sesli arama kaydı */
  call?: CallLog;
};

function callItems(calls: CallLog[] | undefined): Message[] {
  return (calls ?? []).map((c) => ({ id: `call:${c.id}`, senderId: c.callerId, createdAt: c.createdAt, text: null, call: c }));
}

/** Mesaj + arama listelerini id'ye göre birleştirip zamana göre sıralar (aynı id'li kayıt güncellenir). */
function mergeItems(prev: Message[], extra: Message[]) {
  if (!extra.length) return prev;
  const map = new Map(prev.map((m) => [m.id, m]));
  for (const m of extra) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return "Bugün";
  if (d.toDateString() === new Date(Date.now() - 86400_000).toDateString()) return "Dün";
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [key, setKey] = useState<DeviceKey | null>(null);
  const [other, setOther] = useState<SocialUser | null>(null);
  const { call: startCall } = useCall();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [safety, setSafety] = useState<{ groups: string[]; mine: DmDevice[]; theirs: DmDevice[] } | null>(null);
  const lastAt = useRef<string | null>(null);
  const listRef = useRef<FlatList<Message>>(null);

  const decode = useCallback(
    (rows: DmRawMessage[], k: DeviceKey): Message[] =>
      rows.map((m) => ({ id: m.id, senderId: m.senderId, createdAt: m.createdAt, text: decrypt(m, k) })),
    [],
  );

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const k = await ensureDevice(user.id);
        if (cancelled) return;
        setKey(k);
        const d = await api.getDmMessages(conversationId, k.deviceId);
        if (cancelled) return;
        setOther(d.other);
        setOtherReadAt(d.otherLastReadAt);
        const list = decode(d.messages, k);
        setMessages(mergeItems(list, callItems(d.calls)));
        setHasOlder(d.messages.length >= 60);
        lastAt.current = list.at(-1)?.createdAt ?? null;
        void api.markConversationRead(conversationId).catch(() => undefined);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Sohbet açılamadı");
          setMessages([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user, conversationId, decode]);

  // Yeni mesajlar: ön plandayken 4 sn'de bir
  useEffect(() => {
    if (!key || !user) return;
    let stop = false;
    const tick = async () => {
      if (AppState.currentState !== "active") return;
      const d = await api
        .getDmMessages(conversationId, key.deviceId, lastAt.current ? { after: lastAt.current } : undefined)
        .catch(() => null);
      if (stop || !d) return;
      setOtherReadAt(d.otherLastReadAt);
      const fresh = decode(d.messages, key);
      const calls = callItems(d.calls);
      if (!fresh.length && !calls.length) return;
      if (fresh.length) lastAt.current = fresh.at(-1)!.createdAt;
      setMessages((prev) => {
        const ids = new Set((prev ?? []).map((m) => m.id));
        return mergeItems(prev ?? [], [...fresh.filter((m) => !ids.has(m.id)), ...calls]);
      });
      if (fresh.some((m) => m.senderId !== user.id)) void api.markConversationRead(conversationId).catch(() => undefined);
    };
    const t = setInterval(() => void tick(), 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [key, user, conversationId, decode]);

  const loadOlder = async () => {
    const first = (messages ?? []).find((m) => !m.call);
    if (!key || !first) return;
    const d = await api.getDmMessages(conversationId, key.deviceId, { before: first.createdAt }).catch(() => null);
    if (!d) return;
    const older = decode(d.messages, key);
    setHasOlder(older.length >= 60);
    setMessages((prev) => mergeItems(prev ?? [], [...older, ...callItems(d.calls)]));
  };

  const send = async () => {
    const body = text.trim();
    if (!body || !key || !user || !other) return;
    setSending(true);
    setError(null);
    const tempId = `tmp-${Date.now()}`;
    setMessages((prev) => [...(prev ?? []), { id: tempId, senderId: user.id, createdAt: new Date().toISOString(), text: body, pending: true }]);
    setText("");
    try {
      const r = await sendEncrypted(conversationId, [user.id, other.id], body, key);
      lastAt.current = r.createdAt;
      setMessages((prev) => (prev ?? []).map((m) => (m.id === tempId ? { ...m, id: r.id, createdAt: r.createdAt, pending: false } : m)));
    } catch (e) {
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== tempId));
      setText(body);
      setError(e instanceof Error ? e.message : "Mesaj gönderilemedi");
    } finally {
      setSending(false);
    }
  };

  const openSafety = async () => {
    if (!user || !other) return;
    const d = await api.getDmDevices([user.id, other.id]).catch(() => null);
    if (!d) return;
    setSafety({
      groups: safetyNumber(d.devices.map((x) => x.publicKey)),
      mine: d.devices.filter((x) => x.userId === user.id),
      theirs: d.devices.filter((x) => x.userId === other.id),
    });
  };

  const headerMenu = () => {
    if (!other) return;
    showOptions(other.name, [
      { label: "Güvenlik numarasını doğrula", onPress: () => void openSafety() },
      {
        label: "Profili gör",
        onPress: () => router.push({ pathname: "/user/[username]", params: { username: other.username } } as never),
      },
      {
        label: "Hesabı şikayet et",
        onPress: () =>
          startReport({ targetType: "user", targetId: other.id, user: { id: other.id, username: other.username }, onBlocked: () => router.back() }),
      },
      { label: "Engelle", destructive: true, onPress: () => confirmBlock(other, () => router.back()) },
    ]);
  };

  const callAgain = async () => {
    if (!other) return;
    const err = await startCall({ id: other.id, name: other.name, username: other.username, avatarUrl: other.avatarUrl });
    if (err) setError(err);
  };

  const messageMenu = (m: Message) => {
    if (m.pending || !user || m.call) return;
    if (m.senderId === user.id) {
      showOptions("Mesaj", [
        {
          label: "Herkesten sil",
          destructive: true,
          onPress: () =>
            void api
              .deleteDmMessage(m.id)
              .then(() => setMessages((prev) => (prev ?? []).filter((x) => x.id !== m.id)))
              .catch(() => undefined),
        },
      ]);
    } else {
      showOptions("Mesaj", [
        {
          label: "Mesajı şikayet et",
          onPress: () =>
            startReport({
              targetType: "message",
              targetId: m.id,
              messageText: m.text ?? undefined,
              user: other ? { id: other.id, username: other.username } : undefined,
              onBlocked: () => router.back(),
            }),
        },
      ]);
    }
  };

  const lastMine = [...(messages ?? [])].reverse().find((m) => m.senderId === user?.id && !m.pending && !m.call);
  const seen = Boolean(lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt));

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? insets.top + 44 : 0}
    >
      <Stack.Screen
        options={{
          headerTitle: () =>
            other ? (
              <Pressable style={styles.headerTitle} onPress={headerMenu}>
                <Avatar name={other.name} src={other.avatarUrl} size={28} />
                <View>
                  <Text style={styles.headerName} numberOfLines={1}>
                    {other.name}
                  </Text>
                  <Text style={styles.headerSub}>
                    <Feather name="lock" size={10} color={colors.teal} /> Uçtan uca şifreli
                  </Text>
                </View>
              </Pressable>
            ) : null,
          headerRight: () => (
            <View style={styles.headerActions}>
              {other ? (
                <Pressable
                  hitSlop={8}
                  accessibilityLabel="Sesli ara"
                  onPress={async () => {
                    const err = await startCall({
                      id: other.id,
                      name: other.name,
                      username: other.username,
                      avatarUrl: other.avatarUrl,
                    });
                    if (err) setError(err);
                  }}
                >
                  <Feather name="phone" size={20} color={colors.ink} />
                </Pressable>
              ) : null}
              <Pressable onPress={headerMenu} hitSlop={8} accessibilityLabel="Sohbet seçenekleri">
                <Feather name="more-vertical" size={20} color={colors.ink} />
              </Pressable>
            </View>
          ),
        }}
      />
      {messages === null ? (
        <ActivityIndicator style={{ flex: 1 }} color={colors.muted} />
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 12, gap: 4 }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListHeaderComponent={
            <View style={{ gap: 8, marginBottom: 8 }}>
              <Text style={styles.e2e}>
                Mesajlar yalnızca bu sohbetteki cihazlarda çözülür. Sunucu yalnızca şifreli veriyi saklar.
              </Text>
              {hasOlder ? (
                <Pressable onPress={() => void loadOlder()} style={styles.older}>
                  <Text style={styles.olderText}>Önceki mesajlar</Text>
                </Pressable>
              ) : null}
            </View>
          }
          ListEmptyComponent={<Text style={styles.empty}>Bir merhaba gönder 👋</Text>}
          renderItem={({ item: m, index }) => {
            const mine = m.senderId === user?.id;
            const showDay = index === 0 || dayLabel(messages[index - 1].createdAt) !== dayLabel(m.createdAt);
            return (
              <View>
                {showDay ? <Text style={styles.day}>{dayLabel(m.createdAt)}</Text> : null}
                {m.call ? (
                  <CallRow call={m.call} meId={user?.id ?? null} onPress={() => void callAgain()} />
                ) : (
                <View style={{ alignItems: mine ? "flex-end" : "flex-start" }}>
                  <Pressable
                    onLongPress={() => messageMenu(m)}
                    delayLongPress={300}
                    style={[styles.bubble, mine ? styles.mine : styles.theirs, m.pending && { opacity: 0.6 }]}
                  >
                    <Text style={[styles.msg, mine && { color: "#fff" }, m.text === null && styles.unreadable]}>
                      {m.text ?? "Bu mesaj, bu cihaz eklenmeden önce gönderildiği için burada okunamıyor."}
                    </Text>
                    <Text style={[styles.time, mine && { color: "rgba(255,255,255,0.6)" }]}>
                      {new Date(m.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                    </Text>
                  </Pressable>
                  {lastMine?.id === m.id && seen ? <Text style={styles.seen}>Görüldü</Text> : null}
                </View>
                )}
              </View>
            );
          }}
        />
      )}
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.inputRow}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={key ? "Mesaj yaz…" : "Şifreleme hazırlanıyor…"}
            placeholderTextColor={colors.faint}
            editable={Boolean(key && other)}
            multiline
            maxLength={4000}
            style={styles.input}
          />
          <Pressable
            onPress={() => void send()}
            disabled={!text.trim() || sending || !key}
            style={[styles.sendBtn, (!text.trim() || sending || !key) && { opacity: 0.4 }]}
            accessibilityLabel="Gönder"
          >
            {sending ? <ActivityIndicator color="#fff" size="small" /> : <Feather name="send" size={17} color="#fff" />}
          </Pressable>
        </View>
      </View>

      <Modal visible={Boolean(safety)} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setSafety(null)}>
        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Güvenlik numarası</Text>
            <Pressable onPress={() => setSafety(null)} hitSlop={8}>
              <Feather name="x" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <Text style={styles.sheetCopy}>
            Bu numara @{other?.username} kişisinin ekranındakiyle aynıysa mesajlarınız araya kimse girmeden şifreleniyor
            demektir. Bir cihaz eklenir ya da kaldırılırsa numara değişir.
          </Text>
          <View style={styles.numbers}>
            {safety?.groups.map((g, i) => (
              <Text key={i} style={styles.number}>
                {g}
              </Text>
            ))}
          </View>
          <Text style={styles.devTitle}>Senin cihazların ({safety?.mine.length ?? 0})</Text>
          {safety?.mine.map((d) => (
            <Text key={d.id} style={styles.dev}>
              {d.label}
            </Text>
          ))}
          <Text style={styles.devTitle}>
            @{other?.username} cihazları ({safety?.theirs.length ?? 0})
          </Text>
          {safety?.theirs.length ? (
            safety.theirs.map((d) => (
              <Text key={d.id} style={styles.dev}>
                {d.label}
              </Text>
            ))
          ) : (
            <Text style={styles.dev}>Henüz şifreli mesajlaşmayı açmadı</Text>
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

function CallRow({ call, meId, onPress }: { call: CallLog; meId: string | null; onPress: () => void }) {
  const d = describeCall(call, meId);
  const icon = d.missed ? "phone-missed" : d.outgoing ? "phone-outgoing" : "phone-incoming";
  return (
    <View style={{ alignItems: d.outgoing ? "flex-end" : "flex-start" }}>
      <Pressable
        onPress={onPress}
        accessibilityLabel={`${d.title}, ${d.detail}. Tekrar ara`}
        style={({ pressed }) => [
          styles.callBubble,
          d.outgoing ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 },
          pressed && { opacity: 0.7 },
        ]}
      >
        <View style={[styles.callIcon, { backgroundColor: d.missed ? colors.dangerSoft : colors.tealSoft }]}>
          <Feather name={icon} size={16} color={d.missed ? colors.danger : colors.teal} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.callTitle}>{d.title}</Text>
          <Text style={[styles.callDetail, d.missed && { color: colors.danger }]}>{d.detail}</Text>
        </View>
        <Text style={styles.callTime}>
          {new Date(call.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  callBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minWidth: 220,
    maxWidth: "80%",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  callIcon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  callTitle: { fontSize: 14.5, fontWeight: "700", color: colors.ink },
  callDetail: { fontSize: 12.5, color: colors.muted, marginTop: 1 },
  callTime: { alignSelf: "flex-end", fontSize: 10.5, color: colors.faint },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 18 },
  headerTitle: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 240 },
  headerName: { fontSize: 15, fontWeight: "700", color: colors.ink },
  headerSub: { fontSize: 11, color: colors.muted },
  e2e: { alignSelf: "center", textAlign: "center", fontSize: 12, color: colors.muted, maxWidth: 300 },
  older: { alignSelf: "center", paddingHorizontal: 14, height: 32, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, justifyContent: "center" },
  olderText: { fontSize: 13, fontWeight: "600", color: colors.ink },
  empty: { textAlign: "center", color: colors.muted, marginTop: 40 },
  day: { alignSelf: "center", marginVertical: 10, fontSize: 11, fontWeight: "700", color: colors.faint, textTransform: "uppercase", letterSpacing: 0.6 },
  bubble: { maxWidth: "80%", paddingHorizontal: 13, paddingVertical: 8, borderRadius: 18 },
  mine: { backgroundColor: colors.ink, borderBottomRightRadius: 6 },
  theirs: { backgroundColor: colors.surface, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.line },
  msg: { fontSize: 15.5, lineHeight: 21, color: colors.ink },
  unreadable: { fontStyle: "italic", opacity: 0.7 },
  time: { marginTop: 2, alignSelf: "flex-end", fontSize: 10, color: colors.faint },
  seen: { marginTop: 2, fontSize: 11, color: colors.faint },
  composer: { paddingHorizontal: 10, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.lineStrong, backgroundColor: colors.surface },
  error: { color: colors.danger, fontSize: 13, marginBottom: 6, marginHorizontal: 4 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: {
    flex: 1,
    minHeight: 42,
    maxHeight: 130,
    borderRadius: 21,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 11,
    backgroundColor: colors.bg,
    fontSize: 15.5,
    color: colors.ink,
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.social, alignItems: "center", justifyContent: "center" },
  sheet: { flex: 1, padding: 18, gap: 8, backgroundColor: colors.bg },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: colors.ink },
  sheetCopy: { fontSize: 13.5, lineHeight: 19, color: colors.muted },
  numbers: {
    marginVertical: 10,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  number: { width: "30%", textAlign: "center", fontSize: 18, letterSpacing: 1.5, fontVariant: ["tabular-nums"], color: colors.ink, fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }) },
  devTitle: { marginTop: 8, fontSize: 12.5, fontWeight: "700", color: colors.muted },
  dev: { fontSize: 14, color: colors.ink },
});
