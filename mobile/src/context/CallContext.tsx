import { Feather } from "@expo/vector-icons";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from "react-native";
import InCallManager from "react-native-incall-manager";
import { mediaDevices, RTCPeerConnection } from "react-native-webrtc";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "@/src/api/client";
import { Avatar } from "@/src/components/social/Avatar";
import { CallEngine, type CallPeer, type CallState, type RtcPeer, type RtcStream } from "@/src/lib/call-engine";
import { decrypt, encryptFor, ensureDevice } from "@/src/lib/e2e";
import { useAuth } from "./AuthContext";

type Ctx = {
  state: CallState | null;
  /** Hata metni döner (başarılıysa null) */
  call: (peer: CallPeer) => Promise<string | null>;
};

const CallContext = createContext<Ctx>({ state: null, call: async () => "Arama hazır değil" });

export function useCall() {
  return useContext(CallContext);
}

function createEngine() {
  return new CallEngine({
    createPeer: (config) => new RTCPeerConnection(config as never) as unknown as RtcPeer,
    getUserMedia: async () =>
      (await mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      } as never)) as unknown as RtcStream,
    // Ses parçası gelince react-native-webrtc kendisi çalar
    http: {
      ice: () => api.callIce(),
      devices: async (userId) => (await api.getDmDevices([userId])).devices,
      start: (body) => api.startCall(body),
      signal: (id, body) => api.callSignal(id, body),
      end: (id, reason) => api.endCall(id, reason),
      poll: (deviceId, after, signal) => api.pollCalls(deviceId, after, signal),
    },
    crypto: { encryptFor, decrypt },
  });
}

let shared: CallEngine | null = null;
function getEngine() {
  if (!shared) shared = createEngine();
  return shared;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [engine] = useState(getEngine);
  const [state, setState] = useState<CallState | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => engine.subscribe(setState), [engine]);

  // Uygulama ön plandayken (ya da görüşme sürerken) gelen aramaları dinle
  useEffect(() => {
    if (!userId) {
      engine.stop();
      return;
    }
    let cancelled = false;
    const begin = () => {
      ensureDevice(userId)
        .then((me) => {
          if (!cancelled) engine.start(me);
        })
        .catch(() => undefined);
    };
    if (AppState.currentState === "active") begin();
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") {
        begin();
        engine.networkChanged();
      } else if (s === "background" && !engine.busy) {
        engine.stop();
      }
    });
    return () => {
      cancelled = true;
      sub.remove();
      engine.stop();
    };
  }, [engine, userId]);

  const phase = state?.phase ?? "idle";

  // Ses oturumu: zil, çağrı sesi, ahize/hoparlör, yakınlık sensörü
  useEffect(() => {
    if (phase === "incoming") {
      InCallManager.startRingtone("_DEFAULT_", [0, 800, 1200], "playback", 45);
      Vibration.vibrate([0, 800, 1200], true);
      return () => {
        InCallManager.stopRingtone();
        Vibration.cancel();
      };
    }
    if (phase === "outgoing") {
      InCallManager.start({ media: "audio", ringback: "_DTMF_" });
      return () => InCallManager.stopRingback();
    }
    if (phase === "connecting" || phase === "active" || phase === "reconnecting") {
      InCallManager.start({ media: "audio" });
      InCallManager.setKeepScreenOn(true);
      return;
    }
    // idle / ended
    InCallManager.stop();
    InCallManager.setKeepScreenOn(false);
    return;
  }, [phase]);

  const call = useCallback((peer: CallPeer) => engine.call(peer), [engine]);

  return (
    <CallContext.Provider value={{ state, call }}>
      {children}
      {state && phase !== "idle" ? <CallScreen engine={engine} state={state} /> : null}
    </CallContext.Provider>
  );
}

/* ---------- Görüşme ekranı ---------- */

function useElapsed(since: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [since]);
  if (!since) return null;
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function QualityBars({ q }: { q: 0 | 1 | 2 | 3 }) {
  const color = q === 1 ? "#ef4444" : q === 2 ? "#f59e0b" : "#10b981";
  return (
    <View style={styles.bars} accessibilityLabel={`Bağlantı kalitesi ${q}/3`}>
      {[1, 2, 3].map((i) => (
        <View
          key={i}
          style={[styles.bar, { height: 4 + i * 3, backgroundColor: i <= q ? color : "rgba(255,255,255,0.25)" }]}
        />
      ))}
    </View>
  );
}

function CallScreen({ engine, state }: { engine: CallEngine; state: CallState }) {
  const insets = useSafeAreaInsets();
  const [speaker, setSpeaker] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const live = state.phase === "active" || state.phase === "reconnecting";
  const elapsed = useElapsed(live ? state.connectedAt : null);
  const peer = state.peer;

  useEffect(() => {
    if (state.phase !== "ended") return;
    const t = setTimeout(() => engine.dismiss(), 2200);
    return () => clearTimeout(t);
  }, [state.phase, engine]);

  const toggleSpeaker = () => {
    const next = !speaker;
    setSpeaker(next);
    InCallManager.setForceSpeakerphoneOn(next);
  };

  const status =
    state.phase === "incoming"
      ? "Sesli arama…"
      : state.phase === "outgoing"
        ? "Çalıyor…"
        : state.phase === "connecting"
          ? "Bağlanıyor…"
          : state.phase === "reconnecting"
            ? "Bağlantı yeniden kuruluyor…"
            : state.phase === "ended"
              ? (state.endText ?? "Görüşme sona erdi")
              : elapsed;

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={() => undefined}>
      <View style={[styles.root, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.top}>
          <Avatar name={peer?.name ?? "?"} src={peer?.avatarUrl ?? null} size={112} />
          <Text style={styles.name}>{peer?.name}</Text>
          <Text style={styles.handle}>@{peer?.username}</Text>
          <View style={styles.statusRow}>
            {state.phase === "connecting" || state.phase === "reconnecting" ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : null}
            <Text style={styles.status}>{status}</Text>
          </View>
          {live ? (
            <View style={styles.statsRow}>
              <QualityBars q={state.quality} />
              <Text style={styles.stats}>
                {state.stats.rttMs != null ? `${Math.round(state.stats.rttMs)} ms` : ""}
                {state.stats.lossPct != null && state.stats.lossPct >= 1 ? ` · %${state.stats.lossPct.toFixed(0)} kayıp` : ""}
                {state.stats.relay ? " · röle" : ""}
              </Text>
            </View>
          ) : null}
          <View style={styles.e2e}>
            <Feather name="lock" size={11} color="rgba(255,255,255,0.45)" />
            <Text style={styles.e2eText}>Uçtan uca şifreli</Text>
          </View>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        <View style={styles.controls}>
          {state.phase === "incoming" ? (
            <>
              <RoundBtn label="Reddet" color="#ef4444" icon="phone-off" onPress={() => engine.decline()} />
              <RoundBtn
                label="Cevapla"
                color="#10b981"
                icon="phone"
                busy={accepting}
                onPress={async () => {
                  setAccepting(true);
                  const err = await engine.accept();
                  setAccepting(false);
                  if (err) setError(err);
                }}
              />
            </>
          ) : state.phase === "ended" ? (
            <Pressable onPress={() => engine.dismiss()} style={styles.closeBtn}>
              <Text style={styles.closeText}>Kapat</Text>
            </Pressable>
          ) : (
            <>
              <RoundBtn
                label={state.muted ? "Sesi aç" : "Sessiz"}
                color={state.muted ? "#fff" : "rgba(255,255,255,0.14)"}
                iconColor={state.muted ? "#000" : "#fff"}
                icon={state.muted ? "mic-off" : "mic"}
                onPress={() => engine.setMuted(!state.muted)}
              />
              <RoundBtn label="Kapat" color="#ef4444" icon="phone-off" onPress={() => engine.hangup()} />
              <RoundBtn
                label="Hoparlör"
                color={speaker ? "#fff" : "rgba(255,255,255,0.14)"}
                iconColor={speaker ? "#000" : "#fff"}
                icon="volume-2"
                onPress={toggleSpeaker}
              />
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function RoundBtn({
  label,
  color,
  icon,
  iconColor = "#fff",
  onPress,
  busy,
}: {
  label: string;
  color: string;
  icon: keyof typeof Feather.glyphMap;
  iconColor?: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <View style={styles.btnWrap}>
      <Pressable
        onPress={onPress}
        disabled={busy}
        accessibilityLabel={label}
        style={({ pressed }) => [styles.btn, { backgroundColor: color, opacity: pressed || busy ? 0.7 : 1 }]}
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Feather name={icon} size={26} color={iconColor} />}
      </Pressable>
      <Text style={styles.btnLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#14161a", justifyContent: "space-between" },
  top: { alignItems: "center", paddingHorizontal: 24 },
  name: { marginTop: 18, fontSize: 26, fontWeight: "700", color: "#fff", letterSpacing: -0.5 },
  handle: { marginTop: 2, fontSize: 14, color: "rgba(255,255,255,0.55)" },
  statusRow: { marginTop: 14, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 22 },
  status: { fontSize: 16, color: "rgba(255,255,255,0.85)", fontVariant: ["tabular-nums"] },
  statsRow: { marginTop: 8, flexDirection: "row", alignItems: "flex-end", gap: 8 },
  stats: { fontSize: 12, color: "rgba(255,255,255,0.5)" },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 2 },
  bar: { width: 3, borderRadius: 1 },
  e2e: { marginTop: 10, flexDirection: "row", alignItems: "center", gap: 4 },
  e2eText: { fontSize: 11, color: "rgba(255,255,255,0.45)" },
  error: { marginTop: 12, color: "#fca5a5", fontSize: 14 },
  controls: { flexDirection: "row", justifyContent: "space-evenly", alignItems: "flex-start", paddingHorizontal: 20 },
  btnWrap: { alignItems: "center", gap: 8 },
  btn: { width: 68, height: 68, borderRadius: 34, alignItems: "center", justifyContent: "center" },
  btnLabel: { fontSize: 12, color: "rgba(255,255,255,0.7)" },
  closeBtn: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.14)" },
  closeText: { color: "#fff", fontSize: 15, fontWeight: "600" },
});
