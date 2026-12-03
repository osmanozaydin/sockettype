import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { StationDetail, StationSummary } from "@/src/api/types";
import { colors } from "@/src/theme";

type Props = {
  station: StationSummary;
  detail: StationDetail | null;
  loading: boolean;
  isFavorite: boolean;
  loggedIn: boolean;
  onClose: () => void;
  onToggleFavorite: () => void;
  onRequireAuth: () => void;
};

export function StationSheet({
  station,
  detail,
  loading,
  isFavorite,
  loggedIn,
  onClose,
  onToggleFavorite,
  onRequireAuth,
}: Props) {
  const title = detail?.title ?? station.title;
  const lat = detail?.lat ?? station.lat;
  const lng = detail?.lng ?? station.lng;

  return (
    <View style={styles.sheet}>
      <View style={styles.handle} />
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>{station.brand}</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12}>
          <Text style={styles.close}>Kapat</Text>
        </Pressable>
      </View>

      <View style={styles.chips}>
        <Text
          style={[
            styles.chip,
            station.available ? styles.chipOk : styles.chipWarn,
          ]}
        >
          {station.available ? "Müsait" : "Dolu"}
        </Text>
        <Text style={styles.chipMuted}>{station.sockets.length} soket</Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          style={[styles.btn, styles.btnPrimary]}
          onPress={() =>
            void Linking.openURL(
              `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`,
            )
          }
        >
          <Text style={styles.btnPrimaryText}>Yol tarifi</Text>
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

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 16 }} />
      ) : null}

      {detail ? (
        <View style={styles.detail}>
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
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    maxHeight: "48%",
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.97)",
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    shadowColor: "#12201A",
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: colors.line,
    marginBottom: 10,
  },
  header: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  brand: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 4,
    color: colors.ink,
    fontSize: 20,
    fontWeight: "800",
  },
  close: { color: colors.muted, fontWeight: "600" },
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
  chipWarn: { backgroundColor: "#FFF4E5", color: colors.warn },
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
  actions: { flexDirection: "row", gap: 8, marginTop: 14 },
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
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  btnText: { color: colors.ink, fontWeight: "700" },
  btnPrimaryText: { color: "#fff", fontWeight: "700" },
  detail: { marginTop: 14 },
  muted: { color: colors.muted, fontSize: 13 },
  body: { color: colors.ink, fontWeight: "600", marginTop: 4 },
  link: { color: colors.accentStrong, fontWeight: "700" },
});
