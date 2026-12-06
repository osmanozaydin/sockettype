"use client";

import { Loader2, Lock, Mic, MicOff, Phone, PhoneOff, Wifi } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { CallEngine, type CallPeer, type CallState, type RtcPeer, type RtcStream } from "@/lib/call-engine";
import { decrypt, encryptFor, ensureDevice } from "@/lib/e2e";

type Ctx = {
  state: CallState | null;
  /** Hata metni döner (başarılıysa null) */
  call: (peer: CallPeer) => Promise<string | null>;
  ready: boolean;
};

const CallContext = createContext<Ctx>({ state: null, call: async () => "Arama hazır değil", ready: false });

export function useCall() {
  return useContext(CallContext);
}

async function json<T>(res: Response) {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, status: res.status, data };
}

function createEngine(onRemote: (s: unknown) => void) {
  return new CallEngine({
    createPeer: (config) => new RTCPeerConnection(config as RTCConfiguration) as unknown as RtcPeer,
    getUserMedia: async () =>
      (await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
        video: false,
      })) as unknown as RtcStream,
    onRemoteStream: onRemote,
    http: {
      ice: () => fetch("/api/calls/ice", { cache: "no-store" }).then((r) => r.json()),
      devices: async (userId) => {
        const d = await fetch(`/api/dm/devices?userIds=${encodeURIComponent(userId)}`, { cache: "no-store" }).then((r) =>
          r.json(),
        );
        return (d.devices ?? []) as Array<{ id: string; publicKey: string }>;
      },
      start: (body) =>
        fetch("/api/calls", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).then((r) => json(r)),
      signal: (id, body) =>
        fetch(`/api/calls/${id}/signal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }).then((r) => json(r)),
      end: (id, reason) =>
        fetch(`/api/calls/${id}/end`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
          keepalive: true,
        }).catch(() => undefined),
      poll: (deviceId, after, signal) =>
        fetch(`/api/calls/poll?deviceId=${encodeURIComponent(deviceId)}&after=${after}`, {
          cache: "no-store",
          signal,
        }).then((r) => json(r)),
    },
    crypto: { encryptFor, decrypt },
  });
}

/* ---------- Zil sesleri (WebAudio; dosya gerekmez) ---------- */

function useTone(kind: "ring" | "ringback" | null) {
  useEffect(() => {
    if (!kind) return;
    let ctx: AudioContext | null = null;
    try {
      ctx = new AudioContext();
    } catch {
      return;
    }
    const ac = ctx;
    const gain = ac.createGain();
    gain.gain.value = 0;
    gain.connect(ac.destination);
    const freqs = kind === "ring" ? [440, 480] : [450];
    const oscs = freqs.map((f) => {
      const o = ac.createOscillator();
      o.frequency.value = f;
      o.connect(gain);
      o.start();
      return o;
    });
    // Gelen: 1 sn çal / 2 sn sus (çift ton). Giden (TR çağrı sesi): 1 sn / 4 sn
    const on = 1000;
    const off = kind === "ring" ? 2000 : 4000;
    const level = kind === "ring" ? 0.12 : 0.06;
    const beat = () => {
      const t = ac.currentTime;
      gain.gain.setTargetAtTime(level, t, 0.01);
      gain.gain.setTargetAtTime(0, t + on / 1000, 0.01);
    };
    beat();
    const timer = window.setInterval(beat, on + off);
    void ac.resume().catch(() => undefined);
    return () => {
      window.clearInterval(timer);
      oscs.forEach((o) => o.stop());
      void ac.close();
    };
  }, [kind]);
}

/* ---------- Sağlayıcı ---------- */

/** Uzak sesin çalındığı <audio> öğesi (tek sağlayıcı olduğu için modül düzeyinde) */
let remoteAudio: HTMLAudioElement | null = null;
let remoteStream: MediaStream | null = null;

function playRemote(stream: unknown) {
  remoteStream = stream as MediaStream;
  if (remoteAudio) {
    remoteAudio.srcObject = remoteStream;
    void remoteAudio.play().catch(() => undefined);
  }
}

function bindAudio(el: HTMLAudioElement | null) {
  remoteAudio = el;
  if (el && remoteStream && el.srcObject !== remoteStream) el.srcObject = remoteStream;
}

export function CallProvider({ children }: { children: ReactNode }) {
  const [engine] = useState(() => (typeof window === "undefined" ? null : createEngine(playRemote)));
  const [state, setState] = useState<CallState | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => (engine ? engine.subscribe(setState) : undefined), [engine]);

  // Oturum açıksa bu cihazın anahtarıyla gelen aramaları dinle
  useEffect(() => {
    if (!engine) return;
    let cancelled = false;
    let currentUser: string | null = null;
    const sync = async () => {
      try {
        const d = await fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json());
        const uid: string | null = d.user?.id ?? null;
        if (cancelled) return;
        if (!uid) {
          currentUser = null;
          engine.stop();
          setReady(false);
          return;
        }
        if (uid === currentUser) return;
        currentUser = uid;
        const me = await ensureDevice(uid);
        if (cancelled) return;
        engine.stop();
        engine.start(me);
        setReady(true);
      } catch {
        // sonraki görünürlük değişiminde tekrar denenir
      }
    };
    void sync();
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync();
    };
    const onAuth = () => {
      currentUser = null;
      void sync();
    };
    const onNet = () => engine.networkChanged();
    window.addEventListener("st-auth-changed", onAuth);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onNet);
    const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
    conn?.addEventListener?.("change", onNet);
    return () => {
      cancelled = true;
      engine.stop();
      window.removeEventListener("st-auth-changed", onAuth);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onNet);
      conn?.removeEventListener?.("change", onNet);
    };
  }, [engine]);

  // Sekme kapanırken süren aramayı kapat
  useEffect(() => {
    if (!engine) return;
    const bye = () => engine.hangup();
    window.addEventListener("pagehide", bye);
    return () => window.removeEventListener("pagehide", bye);
  }, [engine]);

  const call = useCallback(
    async (peer: CallPeer) => (engine ? engine.call(peer) : "Arama hazır değil"),
    [engine],
  );

  const phase = state?.phase ?? "idle";
  useTone(phase === "incoming" ? "ring" : phase === "outgoing" ? "ringback" : null);

  // Gelen aramada sekme başlığını yanıp söndür
  useEffect(() => {
    if (phase !== "incoming" || !state?.peer) return;
    const original = document.title;
    const alt = `📞 ${state.peer.name} arıyor`;
    let flip = false;
    const t = window.setInterval(() => {
      flip = !flip;
      document.title = flip ? alt : original;
    }, 1000);
    return () => {
      window.clearInterval(t);
      document.title = original;
    };
  }, [phase, state?.peer]);

  return (
    <CallContext.Provider value={{ state, call, ready }}>
      {children}
      <audio ref={bindAudio} autoPlay playsInline className="hidden" />
      {engine && state && phase !== "idle" ? <CallOverlay engine={engine} state={state} /> : null}
    </CallContext.Provider>
  );
}

/* ---------- Görüşme ekranı ---------- */

function useElapsed(since: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!since) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [since]);
  if (!since) return null;
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function QualityBars({ q }: { q: 0 | 1 | 2 | 3 }) {
  const color = q === 1 ? "bg-red-500" : q === 2 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <span className="inline-flex items-end gap-[2px]" aria-label={`Bağlantı kalitesi ${q}/3`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`w-[3px] rounded-sm ${i <= q ? color : "bg-white/25"}`} style={{ height: 4 + i * 3 }} />
      ))}
    </span>
  );
}

function CallOverlay({ engine, state }: { engine: CallEngine; state: CallState }) {
  const [error, setError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const elapsed = useElapsed(state.phase === "active" || state.phase === "reconnecting" ? state.connectedAt : null);
  const peer = state.peer;

  // Bitiş ekranı kısa süre sonra kapanır
  useEffect(() => {
    if (state.phase !== "ended") return;
    const t = window.setTimeout(() => engine.dismiss(), 2500);
    return () => window.clearTimeout(t);
  }, [state.phase, engine]);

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
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-black/40 p-3 backdrop-blur-sm sm:items-center">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl bg-[#14161a] text-white shadow-2xl">
        <div className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
          <div className={state.phase === "incoming" || state.phase === "outgoing" ? "animate-pulse" : ""}>
            <Avatar name={peer?.name ?? "?"} src={peer?.avatarUrl ?? null} size={92} />
          </div>
          <p className="mt-4 text-xl font-semibold tracking-tight">{peer?.name}</p>
          <p className="text-sm text-white/55">@{peer?.username}</p>
          <p className="mt-3 flex min-h-6 items-center gap-2 text-[15px] text-white/85">
            {state.phase === "connecting" || state.phase === "reconnecting" ? <Loader2 size={15} className="animate-spin" /> : null}
            {status}
          </p>
          {state.phase === "active" || state.phase === "reconnecting" ? (
            <p className="mt-2 flex items-center gap-2 text-xs text-white/50">
              <QualityBars q={state.quality} />
              {state.stats.rttMs != null ? `${Math.round(state.stats.rttMs)} ms` : null}
              {state.stats.lossPct != null && state.stats.lossPct >= 1 ? ` · %${state.stats.lossPct.toFixed(0)} kayıp` : null}
              {state.stats.relay ? (
                <span className="inline-flex items-center gap-1">
                  · <Wifi size={11} /> röle
                </span>
              ) : null}
            </p>
          ) : null}
          <p className="mt-2 flex items-center gap-1 text-[11px] text-white/40">
            <Lock size={10} /> Uçtan uca şifreli
          </p>
          {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
        </div>

        <div className="flex items-center justify-center gap-6 border-t border-white/10 px-6 py-5">
          {state.phase === "incoming" ? (
            <>
              <RoundBtn label="Reddet" tone="red" onClick={() => engine.decline()}>
                <PhoneOff size={24} />
              </RoundBtn>
              <RoundBtn
                label="Cevapla"
                tone="green"
                disabled={accepting}
                onClick={async () => {
                  setAccepting(true);
                  const err = await engine.accept();
                  setAccepting(false);
                  if (err) setError(err);
                }}
              >
                {accepting ? <Loader2 size={24} className="animate-spin" /> : <Phone size={24} />}
              </RoundBtn>
            </>
          ) : state.phase === "ended" ? (
            <button type="button" onClick={() => engine.dismiss()} className="btn btn-ghost text-white">
              Kapat
            </button>
          ) : (
            <>
              <RoundBtn
                label={state.muted ? "Sesi aç" : "Sessize al"}
                tone={state.muted ? "light" : "dark"}
                onClick={() => engine.setMuted(!state.muted)}
                disabled={state.phase === "outgoing"}
              >
                {state.muted ? <MicOff size={22} /> : <Mic size={22} />}
              </RoundBtn>
              <RoundBtn label="Kapat" tone="red" onClick={() => engine.hangup()}>
                <PhoneOff size={24} />
              </RoundBtn>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function RoundBtn({
  children,
  label,
  tone,
  onClick,
  disabled,
}: {
  children: ReactNode;
  label: string;
  tone: "red" | "green" | "dark" | "light";
  onClick: () => void;
  disabled?: boolean;
}) {
  const cls =
    tone === "red"
      ? "bg-red-500 hover:bg-red-600"
      : tone === "green"
        ? "bg-emerald-500 hover:bg-emerald-600"
        : tone === "light"
          ? "bg-white text-black"
          : "bg-white/12 hover:bg-white/20";
  return (
    <span className="flex flex-col items-center gap-1.5">
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onClick}
        className={`flex h-14 w-14 items-center justify-center rounded-full transition disabled:opacity-50 ${cls}`}
      >
        {children}
      </button>
      <span className="text-[11px] text-white/60">{label}</span>
    </span>
  );
}
