import { useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { StationDetail, StationSummary } from "@/src/api/types";
import { useKeyboardHeight } from "@/src/hooks/useKeyboardHeight";
import { openDirections, shareStationOrRoute } from "@/src/lib/share";
import { colors } from "@/src/theme";
import { glassTabClearance } from "@/src/theme/layout";
import { StationCommunity } from "./StationCommunity";

function socketState(now?: { status: string; since: string | null }) {
  switch (now?.status) {
    case "FREE":
      return { label: "Müsait", note: null, color: colors.available, bg: colors.availableSoft };
    case "IN_USE":
      return {
        label: "Şarjda",
        note: now.since ? `${now.since} itibarıyla` : null,
        color: colors.warn,
        bg: colors.warnSoft,
      };
    case "RESERVED":
      return { label: "Rezerve", note: null, color: colors.warn, bg: colors.warnSoft };
    case "FAULT":
      return {
        label: "Arızalı",
        note: now.since ? `${now.since} itibarıyla` : null,
        color: colors.danger,
        bg: colors.dangerSoft,
      };
    default:
      return { label: "Bilinmiyor", note: null, color: colors.muted, bg: colors.elevated };
  }
}

type Props = {
  station: StationSummary;
  detail: StationDetail | null;
  loading: boolean;
  isFavorite: boolean;
  loggedIn: boolean;
  collapsed?: boolean;
  onClose: () => void;
  onToggleCollapsed?: () => void;
  onToggleFavorite: () => void;
  onRequireAuth: () => void;
  onGo: (station: StationSummary, detail: StationDetail | null) => void;
};

export function StationSheet({
  station,
  detail,
  loading,
  isFavorite,
  loggedIn,
  collapsed = false,
  onClose,
  onToggleCollapsed,
  onToggleFavorite,
  onRequireAuth,
  onGo,
}: Props) {
  const insets = useSafeAreaInsets();
  const keyboardHeight = useKeyboardHeight();
  const [shareHint, setShareHint] = useState<string | null>(null);

  const title = detail?.title ?? station.title;
  const freeCount = detail ? detail.sockets.filter((s) => s.now?.status === "FREE").length : null;
  // Detay geldiyse anlık soket durumunu esas al (liste birkaç dakika geride olabiliyor)
  const isAvailable = detail ? (freeCount ?? 0) > 0 : station.available;
  const lat = detail?.lat ?? station.lat;
  const lng = detail?.lng ?? station.lng;
  const tabClear = glassTabClearance(insets, 12);
  const bottomPad = 12 + (keyboardHeight > 0 ? 8 : 0);
  const bottomOffset =
    keyboardHeight > 0 ? Math.max(keyboardHeight - insets.bottom + 8, 12) : tabClear;

  if (collapsed) {
    return (
      <Pressable
        style={[styles.peek, { bottom: bottomOffset, paddingBottom: bottomPad }]}
        onPress={onToggleCollapsed}
      >
        <View style={styles.handleLight} />
        <View style={styles.peekRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.peekBrand}>{station.brand}</Text>
            <Text style={styles.peekTitle} numberOfLines={1}>
              {title}
            </Text>
          </View>
          <View style={styles.peekOpen}>
            <Text style={styles.peekOpenText}>Aç</Text>
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <View
      style={[
        styles.sheet,
        {
          bottom: bottomOffset,
          paddingBottom: bottomPad,
          maxHeight: keyboardHeight > 0 ? "40%" : "56%",
        },
      ]}
    >
      <Pressable onPress={onToggleCollapsed} hitSlop={8}>
        <View style={styles.handle} />
        <Text style={styles.collapseHint}>Haritayı görmek için dokun</Text>
      </Pressable>

      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>{station.brand}</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
          <Text style={styles.close}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.chips}>
        <Text
          style={[
            styles.chip,
            isAvailable ? styles.chipOk : styles.chipWarn,
          ]}
        >
          {isAvailable
            ? detail
              ? `${freeCount}/${detail.sockets.length} müsait`
              : "Müsait"
            : "Dolu"}
        </Text>
        {station.green === "EVET" ? (
          <Text style={[styles.chip, styles.chipGreen]}>Yeşil enerji</Text>
        ) : null}
        <Text style={styles.chipMuted}>{station.sockets.length} soket</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, styles.btnPrimary]}
          onPress={() => {
            if (!loggedIn) {
              onRequireAuth();
              return;
            }
            onGo(station, detail);
          }}
        >
          <Text style={styles.btnPrimaryText}>Git</Text>
        </Pressable>
        <Pressable
          style={styles.btn}
          onPress={() => {
            void (async () => {
              setShareHint(null);
              const ok = await shareStationOrRoute({
                lat,
                lng,
                label: title,
              });
              setShareHint(
                ok
                  ? "Paylaşım listesinden Tesla veya harita uygulamasını seçin."
                  : "Harita açıldı.",
              );
            })();
          }}
        >
          <Text style={styles.btnText}>Paylaş</Text>
        </Pressable>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={styles.btn}
          onPress={() => void openDirections(lat, lng, title)}
        >
          <Text style={styles.btnText}>Yol tarifi</Text>
        </Pressable>
        <Pressable
          style={styles.btn}
          onPress={() => {
            if (!loggedIn) {
              onRequireAuth();
              return;
            }
            onToggleFavorite();
          }}
        >
          <Text style={styles.btnText}>
            {isFavorite ? "Favoriden çıkar" : "Favorile"}
          </Text>
        </Pressable>
      </View>

      {shareHint ? (
        <Text style={styles.hint}>{shareHint}</Text>
      ) : null}

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 16 }} />
      ) : null}

      {detail ? (
        <ScrollView
          style={styles.detailScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.muted}>Adres</Text>
          <Text style={styles.body}>{detail.address}</Text>
          <Text style={[styles.muted, { marginTop: 12 }]}>Operatör</Text>
          <Text style={styles.body}>{detail.operatortitle}</Text>
          {detail.phone ? (
            <Pressable
              onPress={() => void Linking.openURL(`tel:${detail.phone}`)}
              style={{ marginTop: 12 }}
            >
              <Text style={styles.link}>Ara: {detail.phone}</Text>
            </Pressable>
          ) : null}
          {detail.sockets.length > 0 ? (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.muted}>Soketler</Text>
              {detail.sockets.map((s) => {
                const st = socketState(s.now);
                return (
                  <View key={s.id} style={styles.socketRow}>
                    <View style={[styles.socketDot, { backgroundColor: st.color }]} />
                    <View style={styles.socketBody}>
                      <Text style={styles.socketTitle} numberOfLines={1}>
                        {s.type} · {s.subType.replace(/^(AC|DC)_/, "").replaceAll("_", " ")} · {s.power} kW
                      </Text>
                      <Text style={styles.socketSub} numberOfLines={1}>
                        #{s.socketNumber}
                        {s.price > 0 ? ` · ${s.price.toFixed(2)} ₺` : ""}
                        {st.note ? ` · ${st.note}` : ""}
                      </Text>
                    </View>
                    <Text style={[styles.socketBadge, { color: st.color, backgroundColor: st.bg }]}>
                      {st.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : null}
          <StationCommunity
            key={station.id}
            stationId={station.id}
            stationName={title}
            loggedIn={loggedIn}
            onRequireAuth={onRequireAuth}
          />
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40,
    borderRadius: 28,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    paddingHorizontal: 16,
    paddingTop: 10,
    shadowColor: "#14161A",
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  peek: {
    position: "absolute",
    left: 12,
    right: 12,
    zIndex: 40,
    borderRadius: 26,
    backgroundColor: colors.glassStrong,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  handleLight: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(20,22,26,0.18)",
    marginBottom: 10,
  },
  collapseHint: {
    textAlign: "center",
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
    marginTop: 6,
    marginBottom: 8,
  },
  peekRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  peekBrand: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "500",
  },
  peekTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "600",
    marginTop: 2,
  },
  peekOpen: {
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  peekOpenText: { color: colors.onAccent, fontWeight: "600", fontSize: 12 },
  header: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  brand: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "500",
  },
  title: {
    marginTop: 4,
    color: colors.ink,
    fontSize: 20,
    fontWeight: "600",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  close: { color: colors.muted, fontWeight: "700", fontSize: 14 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "700",
  },
  chipOk: { backgroundColor: colors.accentSoft, color: colors.accentStrong },
  chipWarn: { backgroundColor: colors.warnSoft, color: colors.warn },
  chipGreen: { backgroundColor: colors.availableSoft, color: colors.available },
  chipMuted: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.bg,
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
    overflow: "hidden",
  },
  actions: { flexDirection: "row", gap: 8, marginTop: 10 },
  btn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: colors.elevated,
  },
  btnPrimary: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  btnText: { color: colors.ink, fontWeight: "700" },
  btnPrimaryText: { color: colors.onAccent, fontWeight: "700" },
  hint: {
    marginTop: 10,
    borderRadius: 14,
    backgroundColor: colors.accentSoft,
    color: colors.accentStrong,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: "600",
    overflow: "hidden",
  },
  detailScroll: { marginTop: 12 },
  muted: { color: colors.muted, fontSize: 13 },
  body: { color: colors.ink, fontWeight: "600", marginTop: 4 },
  link: { color: colors.accentStrong, fontWeight: "700" },
  socketRow: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 12,
    backgroundColor: colors.bg,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  socketDot: { width: 10, height: 10, borderRadius: 5 },
  socketBody: { flex: 1, minWidth: 0 },
  socketTitle: { color: colors.ink, fontWeight: "700", fontSize: 14 },
  socketSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  socketBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    overflow: "hidden",
    fontSize: 12,
    fontWeight: "700",
  },
});
