import { Feather } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { api } from "@/src/api/client";
import type { Club } from "@/src/api/types";
import { colors, radius } from "@/src/theme";

/** Kulüp akışındaki seçim çubuğu. */
export function ClubBar({
  joined,
  active,
  onSelect,
  onManage,
}: {
  joined: Club[];
  active: string | null;
  onSelect: (key: string | null) => void;
  onManage: () => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.bar}>
      <Chip on={active == null} icon="users" label="Tüm kulüplerim" onPress={() => onSelect(null)} />
      {joined.map((c) => (
        <Chip key={c.key} on={active === c.key} icon="truck" label={c.name} onPress={() => onSelect(c.key)} />
      ))}
      <Chip on={false} icon="settings" label="Kulüpler" onPress={onManage} />
    </ScrollView>
  );
}

function Chip({
  on,
  icon,
  label,
  onPress,
}: {
  on: boolean;
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Feather name={icon} size={12} color={on ? colors.onAccent : colors.ink2} />
      <Text style={[s.chipText, on && { color: colors.onAccent }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Henüz kulübü olmayanlara tanıtım ve garajına göre öneriler. */
export function ClubIntro({
  suggested,
  loggedIn,
  onJoin,
  onBrowse,
}: {
  suggested: Club[];
  loggedIn: boolean;
  onJoin: (c: Club) => void;
  onBrowse: () => void;
}) {
  return (
    <View style={s.intro}>
      <View style={s.introTile}>
        <Feather name="truck" size={18} color={colors.accent} />
      </View>
      <Text style={s.introTitle}>Araç kulüplerine katıl</Text>
      <Text style={s.introCopy}>
        Aynı aracı kullananlarla gerçek menzil, kış performansı ve şarj deneyimlerini paylaş.
      </Text>
      {loggedIn
        ? suggested.map((c) => (
            <Pressable key={c.key} style={[s.btn, s.btnSocial]} onPress={() => onJoin(c)}>
              <Feather name="plus" size={14} color="#fff" />
              <Text style={[s.btnText, { color: "#fff" }]}>{c.name} kulübüne katıl</Text>
            </Pressable>
          ))
        : null}
      <Pressable style={s.btn} onPress={onBrowse}>
        <Text style={s.btnText}>{loggedIn ? "Tüm kulüpleri gör" : "Giriş yap"}</Text>
      </Pressable>
    </View>
  );
}

function ClubRow({ club, onToggle, onOpen }: { club: Club; onToggle: (c: Club) => Promise<void>; onOpen: (c: Club) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <View style={s.row}>
      <Pressable style={s.rowMain} disabled={!club.joined} onPress={() => onOpen(club)}>
        <View style={[s.rowIcon, club.ownsVehicle && { backgroundColor: colors.tealSoft }]}>
          <Feather name="truck" size={15} color={club.ownsVehicle ? colors.teal : colors.accent} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.rowTitle} numberOfLines={1}>
            {club.name}
          </Text>
          <Text style={s.rowMeta}>
            {club.members.toLocaleString("tr-TR")} üye{club.ownsVehicle ? " · garajında var" : ""}
          </Text>
        </View>
      </Pressable>
      <Pressable
        style={[s.joinBtn, !club.joined && s.joinBtnOn, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={() => {
          setBusy(true);
          void onToggle(club).finally(() => setBusy(false));
        }}
      >
        {busy ? (
          <ActivityIndicator size="small" color={club.joined ? colors.ink : "#fff"} />
        ) : (
          <Text style={[s.joinText, !club.joined && { color: "#fff" }]}>{club.joined ? "Üyesin" : "Katıl"}</Text>
        )}
      </Pressable>
    </View>
  );
}

type Lists = { joined: Club[]; suggested: Club[]; clubs: Club[] };

/** Kulüpleri keşfet / yönet. */
export function ClubsModal({
  visible,
  onClose,
  onChanged,
  onOpenClub,
}: {
  visible: boolean;
  onClose: () => void;
  onChanged: () => void;
  onOpenClub: (key: string) => void;
}) {
  const [q, setQ] = useState("");
  const [lists, setLists] = useState<Lists | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const handle = setTimeout(
      () => {
        api
          .getClubs(q)
          .then((d) => {
            if (cancelled) return;
            setLists(d);
            setError(null);
          })
          .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Kulüpler yüklenemedi"));
      },
      q.trim() ? 300 : 0,
    );
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [visible, q]);

  const toggle = async (club: Club) => {
    try {
      const r = await api.setClubMembership(club.key, !club.joined);
      const patch = (list: Club[]) => list.map((c) => (c.key === club.key ? { ...c, joined: r.joined, members: r.members } : c));
      setLists((d) =>
        d
          ? {
              joined: r.joined
                ? [...d.joined.filter((c) => c.key !== club.key), { ...club, joined: true, members: r.members }]
                : d.joined.filter((c) => c.key !== club.key),
              suggested: patch(d.suggested),
              clubs: patch(d.clubs),
            }
          : d,
      );
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    }
  };

  const open = (c: Club) => {
    onOpenClub(c.key);
    onClose();
  };
  const searching = q.trim().length > 0;
  const close = () => {
    setQ("");
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={s.head}>
          <View style={{ width: 60 }} />
          <Text style={s.headTitle}>Araç kulüpleri</Text>
          <Pressable onPress={close} hitSlop={8} style={{ width: 60, alignItems: "flex-end" }}>
            <Text style={s.headDone}>Kapat</Text>
          </Pressable>
        </View>
        <View style={s.search}>
          <Feather name="search" size={15} color={colors.faint} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Marka ya da model ara"
            placeholderTextColor={colors.faint}
            style={s.searchInput}
          />
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 8 }} keyboardShouldPersistTaps="handled">
          {error ? <Text style={s.error}>{error}</Text> : null}
          {!lists ? <ActivityIndicator style={{ marginTop: 24 }} color={colors.muted} /> : null}
          {lists && !searching && lists.joined.length ? (
            <>
              <Text style={s.section}>Kulüplerin</Text>
              {lists.joined.map((c) => (
                <ClubRow key={`j-${c.key}`} club={c} onToggle={toggle} onOpen={open} />
              ))}
            </>
          ) : null}
          {lists && !searching && lists.suggested.length ? (
            <>
              <Text style={s.section}>Garajına göre önerilen</Text>
              {lists.suggested.map((c) => (
                <ClubRow key={`s-${c.key}`} club={c} onToggle={toggle} onOpen={open} />
              ))}
            </>
          ) : null}
          {lists ? (
            <>
              <Text style={s.section}>{searching ? "Sonuçlar" : "Tüm kulüpler"}</Text>
              {!lists.clubs.length ? <Text style={s.rowMeta}>Kulüp bulunamadı.</Text> : null}
              {lists.clubs.slice(0, searching ? 60 : 40).map((c) => (
                <ClubRow key={`a-${c.key}`} club={c} onToggle={toggle} onOpen={open} />
              ))}
            </>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  bar: { gap: 6, paddingBottom: 10 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
    maxWidth: 200,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 12.5, fontWeight: "600", color: colors.ink2 },
  intro: {
    alignItems: "center",
    gap: 8,
    padding: 20,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  introTile: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  introTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  introCopy: { fontSize: 13, color: colors.muted, textAlign: "center", lineHeight: 18, marginBottom: 4 },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    alignSelf: "stretch",
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    backgroundColor: colors.surface,
  },
  btnSocial: { backgroundColor: colors.social, borderColor: colors.social },
  btnText: { fontSize: 13.5, fontWeight: "700", color: colors.ink },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.lineStrong,
  },
  headTitle: { fontSize: 16, fontWeight: "700", color: colors.ink },
  headDone: { fontSize: 15, fontWeight: "600", color: colors.accent },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    margin: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  section: { fontSize: 12, fontWeight: "700", color: colors.faint, marginTop: 8, textTransform: "uppercase", letterSpacing: 0.6 },
  error: { color: colors.danger, fontSize: 13 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  rowTitle: { fontSize: 14, fontWeight: "700", color: colors.ink },
  rowMeta: { fontSize: 12, color: colors.muted },
  joinBtn: {
    minWidth: 74,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  joinBtnOn: { backgroundColor: colors.social, borderColor: colors.social },
  joinText: { fontSize: 13, fontWeight: "700", color: colors.ink },
});
