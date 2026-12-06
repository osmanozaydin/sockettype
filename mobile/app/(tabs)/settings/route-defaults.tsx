import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "@/src/api/client";
import { SettingsScreen } from "@/src/components/SettingsScreen";
import { RoutePrefs } from "@/src/components/route/RouteEditor";
import type { RouteStrategy, SocketFilter } from "@/src/api/types";
import { useAuth } from "@/src/context/AuthContext";
import { colors } from "@/src/theme";

function Stepper({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.muted}>{label}</Text>
        <Text style={styles.value}>%{value}</Text>
      </View>
      <View style={styles.stepper}>
        <Pressable
          style={styles.stepBtn}
          onPress={() => onChange(Math.max(min, value - 5))}
        >
          <Text style={styles.stepText}>−</Text>
        </Pressable>
        <Pressable
          style={styles.stepBtn}
          onPress={() => onChange(Math.min(max, value + 5))}
        >
          <Text style={styles.stepText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function RouteDefaultsSettings() {
  const { user } = useAuth();
  const [endSoc, setEndSoc] = useState(20);
  const [chargeTarget, setChargeTarget] = useState(80);
  const [strategy, setStrategy] = useState<RouteStrategy>("auto");
  const [socketFilter, setSocketFilter] = useState<SocketFilter>("any");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    void api
      .getSettings()
      .then((data) => {
        setEndSoc(data.settings.defaultEndSoc);
        setChargeTarget(data.settings.chargeTargetSoc);
        setStrategy(data.settings.routeStrategy ?? "auto");
        setSocketFilter(data.settings.socketFilter ?? "any");
      })
      .catch(() => undefined);
  }, [user]);

  if (!user) {
    return (
      <SettingsScreen>
        <Text style={styles.muted}>Giriş gerekli</Text>
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen>
      <Text style={styles.help}>
        Rota planlarken kullanılacak varsayılanlar. Planlarken her seferinde değiştirebilirsin;
        “Otomatik” seçiliyse sistem en dengeli rotayı kendisi kurar.
      </Text>
      <View style={styles.prefs}>
        <RoutePrefs
          strategy={strategy}
          socketFilter={socketFilter}
          onStrategy={setStrategy}
          onSocketFilter={setSocketFilter}
        />
      </View>
      <Stepper
        label="Varsayılan varış şarjı"
        value={endSoc}
        min={5}
        max={80}
        onChange={setEndSoc}
      />
      <Stepper
        label="İstasyonda maksimum şarj"
        value={chargeTarget}
        min={50}
        max={100}
        onChange={setChargeTarget}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {message ? <Text style={styles.ok}>{message}</Text> : null}
      <Pressable
        style={[styles.btn, busy && { opacity: 0.6 }]}
        disabled={busy}
        onPress={() => {
          setBusy(true);
          setError(null);
          setMessage(null);
          void api
            .updateSettings({
              defaultEndSoc: endSoc,
              chargeTargetSoc: chargeTarget,
              routeStrategy: strategy,
              socketFilter,
            })
            .then(() => setMessage("Kaydedildi"))
            .catch((e) =>
              setError(e instanceof Error ? e.message : "Kaydedilemedi"),
            )
            .finally(() => setBusy(false));
        }}
      >
        <Text style={styles.btnText}>{busy ? "Kaydediliyor…" : "Kaydet"}</Text>
      </Pressable>
    </SettingsScreen>
  );
}

const styles = StyleSheet.create({
  help: { color: colors.muted, marginBottom: 14 },
  muted: { color: colors.muted },
  prefs: {
    borderRadius: 26,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 26,
    backgroundColor: colors.elevated,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    marginBottom: 10,
  },
  value: { marginTop: 2, letterSpacing: -0.8,
    fontSize: 22, fontWeight: "600", color: colors.ink },
  stepper: { flexDirection: "row", gap: 8 },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
  stepText: { fontSize: 20, fontWeight: "700", color: colors.ink },
  btn: {
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: colors.ink,
    paddingVertical: 14,
    alignItems: "center",
  },
  btnText: { color: colors.onAccent, fontWeight: "600" },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
  ok: {
    color: colors.accentStrong,
    backgroundColor: colors.accentSoft,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    overflow: "hidden",
  },
});
