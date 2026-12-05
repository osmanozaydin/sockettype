import { Feather } from "@expo/vector-icons";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import type { DmConversation, DmDevice, SocialSearchUser } from "@/src/api/types";
import { Avatar } from "@/src/components/social/Avatar";
import { useAuth } from "@/src/context/AuthContext";
import { ensureDevice } from "@/src/lib/e2e";
import { timeAgo } from "@/src/lib/time";
import { colors, radius } from "@/src/theme";

export default function MessagesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [list, setList] = useState<DmConversation[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await api.getConversations();
      setList(d.conversations);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Mesajlar yüklenemedi");
      setList((x) => x ?? []);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    ensureDevice(user.id)
      .then((k) => setDeviceId(k.deviceId))
      .catch((e) => setError(e instanceof Error ? e.message : "Şifreleme anahtarı oluşturulamadı"));
  }, [user]);

  // Profildeki "Mesaj" düğmesi: ?to=userId → sohbeti aç
  useEffect(() => {
    if (!user || !to) return;
    api
      .openConversation(to)
      .then((c) => router.replace({ pathname: "/messages/[id]", params: { id: c.id } } as never))
      .catch((e) => setError(e instanceof Error ? e.message : "Sohbet açılamadı"));
  }, [user, to, router]);

  useFocusEffect(
    useCallback(() => {
      if (user) void load();
    }, [user, load]),
  );

  if (!user) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Mesajlaşmak için giriş yap.</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/auth")}>
          <Text style={styles.primaryText}>Giriş yap</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={{ flexDirection: "row", gap: 16 }}>
              <Pressable onPress={() => setDevicesOpen(true)} hitSlop={8} accessibilityLabel="Cihazlarım">
                <Feather name="smartphone" size={19} color={colors.ink} />
              </Pressable>
              <Pressable onPress={() => setNewOpen(true)} hitSlop={8} accessibilityLabel="Yeni mesaj">
                <Feather name="edit" size={19} color={colors.ink} />
              </Pressable>
            </View>
          ),
        }}
      />
      <FlatList
        data={list ?? []}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load();
            }}
          />
        }
        ListHeaderComponent={
          <View style={styles.e2e}>
            <Feather name="lock" size={13} color={colors.teal} />
            <Text style={styles.e2eText}>Uçtan uca şifreli. Mesajlarını SocketType dahil kimse okuyamaz.</Text>
          </View>
        }
        ListEmptyComponent={
          list === null ? (
            <ActivityIndicator style={{ marginTop: 40 }} color={colors.muted} />
          ) : (
            <View style={styles.center}>
              <Feather name="send" size={22} color={colors.faint} />
              <Text style={styles.emptyTitle}>{error ?? "Henüz mesajın yok"}</Text>
              <Text style={styles.emptyCopy}>Bir profildeki “Mesaj” düğmesiyle ya da sağ üstteki kalemle sohbet başlat.</Text>
            </View>
          )
        }
        renderItem={({ item: c }) => (
          <Pressable
            style={styles.row}
            onPress={() => router.push({ pathname: "/messages/[id]", params: { id: c.id } } as never)}
          >
            <Avatar name={c.user.name} src={c.user.avatarUrl} size={50} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.name, c.unread > 0 && { fontWeight: "800" }]} numberOfLines={1}>
                {c.user.name}
              </Text>
              <Text style={styles.sub} numberOfLines={1}>
                {c.hasMessages
                  ? `${c.unread ? `${c.unread} yeni mesaj` : c.lastFromMe ? "Sen: şifreli mesaj" : "Şifreli mesaj"} · ${timeAgo(c.lastMessageAt)}`
                  : `@${c.user.username}`}
              </Text>
            </View>
            {c.unread ? <View style={styles.dot} /> : null}
          </Pressable>
        )}
      />
      <NewMessageModal
        visible={newOpen}
        onClose={() => setNewOpen(false)}
        onPick={(userId) => {
          setNewOpen(false);
          api
            .openConversation(userId)
            .then((c) => router.push({ pathname: "/messages/[id]", params: { id: c.id } } as never))
            .catch((e) => Alert.alert("Sohbet açılamadı", e instanceof Error ? e.message : "Hata"));
        }}
      />
      <DevicesModal visible={devicesOpen} currentId={deviceId} onClose={() => setDevicesOpen(false)} />
    </View>
  );
}

function NewMessageModal({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<SocialSearchUser[]>([]);

  useEffect(() => {
    const term = q.trim();
    if (!term) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .searchSocial(term)
        .then((d) => !cancelled && setUsers(d.users.filter((u) => !u.isMe)))
        .catch(() => undefined);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [q]);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Yeni mesaj</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Feather name="x" size={22} color={colors.ink} />
          </Pressable>
        </View>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Kişi ara"
          placeholderTextColor={colors.faint}
          autoFocus
          autoCapitalize="none"
          style={styles.search}
        />
        <FlatList
          data={q.trim() ? users : []}
          keyExtractor={(u) => u.id}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => onPick(item.id)}>
              <Avatar name={item.name} src={item.avatarUrl} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.sub}>@{item.username}</Text>
              </View>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

function DevicesModal({ visible, currentId, onClose }: { visible: boolean; currentId: string | null; onClose: () => void }) {
  const [devices, setDevices] = useState<DmDevice[] | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    api
      .getDmDevices()
      .then((d) => !cancelled && setDevices(d.devices))
      .catch(() => !cancelled && setDevices([]));
    return () => {
      cancelled = true;
    };
  }, [visible]);

  const revoke = (d: DmDevice) =>
    Alert.alert(
      "Cihaz kaldırılsın mı?",
      "Bu cihaz şifreli mesajlardan çıkarılır; oradaki mesaj geçmişi okunamaz hale gelir ve yeni mesaj alamaz.",
      [
        { text: "Vazgeç", style: "cancel" },
        {
          text: "Kaldır",
          style: "destructive",
          onPress: () =>
            void api
              .revokeDmDevice(d.id)
              .then(() => setDevices((x) => (x ?? []).filter((y) => y.id !== d.id)))
              .catch(() => undefined),
        },
      ],
    );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.sheetHead}>
          <Text style={styles.sheetTitle}>Şifreli mesaj cihazların</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Feather name="x" size={22} color={colors.ink} />
          </Pressable>
        </View>
        <Text style={styles.emptyCopy}>
          Her cihazın kendi anahtarı vardır. Yeni bir cihaz, eklendiği andan önceki mesajları okuyamaz.
        </Text>
        {devices === null ? (
          <ActivityIndicator style={{ marginTop: 20 }} color={colors.muted} />
        ) : (
          devices.map((d) => (
            <View key={d.id} style={styles.row}>
              <Feather name={d.label.startsWith("iPhone") || d.label.startsWith("Android") ? "smartphone" : "monitor"} size={20} color={colors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>
                  {d.label}
                  {d.id === currentId ? "  · Bu cihaz" : ""}
                </Text>
                <Text style={styles.sub}>
                  Eklendi {new Date(d.createdAt).toLocaleDateString("tr-TR")} · {d.publicKey.slice(0, 8)}…
                </Text>
              </View>
              {d.id !== currentId ? (
                <Pressable onPress={() => revoke(d)} hitSlop={8}>
                  <Feather name="trash-2" size={17} color={colors.danger} />
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: colors.ink, textAlign: "center" },
  emptyCopy: { fontSize: 13.5, color: colors.muted, textAlign: "center", lineHeight: 19 },
  primary: { marginTop: 8, height: 44, paddingHorizontal: 22, borderRadius: 999, backgroundColor: colors.ink, justifyContent: "center" },
  primaryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  e2e: { flexDirection: "row", alignItems: "center", gap: 6, marginHorizontal: 16, marginVertical: 10 },
  e2eText: { flex: 1, fontSize: 12.5, color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  name: { fontSize: 15, fontWeight: "600", color: colors.ink },
  sub: { marginTop: 1, fontSize: 13, color: colors.muted },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.social },
  sheet: { flex: 1, padding: 16, gap: 10, backgroundColor: colors.bg },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: colors.ink },
  search: {
    height: 44,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontSize: 15,
  },
});
