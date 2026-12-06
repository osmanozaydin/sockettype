/**
 * Sesli arama motoru (platformdan bağımsız; web ve mobil aynı dosyayı kullanır).
 *
 * - Medya: WebRTC eşler arası, DTLS-SRTP ile şifreli. Opus; bant genişliği
 *   düştüğünde 6 kbps'e kadar iner. Kayba karşı Opus in-band FEC + RED
 *   (yedekli kodlama), sessizlikte DTX (neredeyse sıfır bant).
 * - Bağlantı: STUN + TURN (UDP/TCP/TLS). Ağ değişirse / koparsa arayan taraf
 *   ICE yeniden başlatır; arama düşmeden devam eder.
 * - Sinyal: SDP ve ICE adayları cihaz anahtarlarıyla (nacl.box) uçtan uca
 *   şifreli taşınır; sunucu araya girip DTLS parmak izini değiştiremez.
 *
 * Bu dosyanın mobil kopyası: mobile/src/lib/call-engine.ts (aynı içerik; ikisini birlikte güncelle).
 */

/* ---------- Minimal WebRTC arayüzleri (DOM ve react-native-webrtc uyumlu) ---------- */

export type IceServer = { urls: string | string[]; username?: string; credential?: string };
type SessionDesc = { type: string; sdp?: string | null };
type IceCand = { candidate: string; sdpMid?: string | null; sdpMLineIndex?: number | null };

export interface RtcTrack {
  enabled: boolean;
  kind: string;
  stop(): void;
}
export interface RtcStream {
  getTracks(): RtcTrack[];
  getAudioTracks(): RtcTrack[];
}
interface RtcSender {
  track: RtcTrack | null;
  getParameters(): { encodings?: Array<Record<string, unknown>> } & Record<string, unknown>;
  setParameters(p: unknown): Promise<void>;
}
interface StatsReport {
  forEach(cb: (s: Record<string, unknown>) => void): void;
}
export interface RtcPeer {
  localDescription: SessionDesc | null;
  remoteDescription: SessionDesc | null;
  connectionState?: string;
  iceConnectionState: string;
  iceGatheringState: string;
  addTrack(track: RtcTrack, stream: RtcStream): RtcSender;
  getSenders(): RtcSender[];
  createOffer(opts?: Record<string, unknown>): Promise<SessionDesc>;
  createAnswer(): Promise<SessionDesc>;
  setLocalDescription(d: SessionDesc): Promise<void>;
  setRemoteDescription(d: SessionDesc): Promise<void>;
  addIceCandidate(c: IceCand): Promise<void>;
  getStats(): Promise<StatsReport>;
  close(): void;
  addEventListener(type: string, cb: (e: never) => void): void;
}

export type DeviceKey = { deviceId: string; publicKey: string; secretKey: Uint8Array };
export type Envelope = { deviceId: string; nonce: string; ciphertext: string };
export type CallPeer = { id: string; name: string; username: string; avatarUrl: string | null };

export type CallSignal = {
  id: number;
  callId: string;
  kind: string;
  fromDeviceId: string | null;
  senderPublicKey: string | null;
  nonce: string | null;
  ciphertext: string | null;
  meta: Record<string, unknown> | null;
};

type HttpResult<T> = { ok: boolean; status: number; data: T & { error?: string; stale?: boolean; busy?: boolean } };

export type CallDeps = {
  createPeer(config: Record<string, unknown>): RtcPeer;
  getUserMedia(): Promise<RtcStream>;
  /** Uzak ses akışı geldiğinde (web: <audio>, mobil: otomatik çalar) */
  onRemoteStream?(stream: unknown): void;
  http: {
    ice(): Promise<{ iceServers: IceServer[]; relay: boolean }>;
    devices(userId: string): Promise<Array<{ id: string; publicKey: string }>>;
    start(body: { calleeId: string; deviceId: string; offers: Envelope[] }): Promise<HttpResult<{ id: string }>>;
    signal(callId: string, body: Record<string, unknown>): Promise<HttpResult<{ ok?: boolean }>>;
    end(callId: string, reason: string): Promise<unknown>;
    poll(deviceId: string, after: number, abort: AbortSignal): Promise<HttpResult<{ cursor: number; signals: CallSignal[] }>>;
  };
  crypto: {
    encryptFor(devices: Array<{ id: string; publicKey: string }>, text: string, me: DeviceKey): Envelope[];
    decrypt(m: { nonce: string | null; ciphertext: string | null; senderPublicKey: string | null }, me: DeviceKey): string | null;
  };
};

export type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "active" | "reconnecting" | "ended";

export type CallState = {
  phase: CallPhase;
  callId: string | null;
  peer: CallPeer | null;
  direction: "out" | "in" | null;
  /** Görüşmenin bağlandığı an (ms) */
  connectedAt: number | null;
  muted: boolean;
  /** 0: yok, 1: zayıf, 2: orta, 3: iyi */
  quality: 0 | 1 | 2 | 3;
  /** Ölçülen değerler (gösterim için) */
  stats: { rttMs: number | null; lossPct: number | null; kbps: number | null; relay: boolean };
  /** Bitiş açıklaması */
  endText: string | null;
};

const IDLE: CallState = {
  phase: "idle",
  callId: null,
  peer: null,
  direction: null,
  connectedAt: null,
  muted: false,
  quality: 0,
  stats: { rttMs: null, lossPct: null, kbps: null, relay: false },
  endText: null,
};

const END_TEXT: Record<string, string> = {
  missed: "Cevap verilmedi",
  declined: "Arama reddedildi",
  busy: "Meşgul",
  failed: "Bağlantı kurulamadı",
  ended: "Görüşme sona erdi",
};

const GATHER_WAIT_MS = 1500;
const RESTART_AFTER_MS = 2500;
const GIVE_UP_MS = 30_000;

/* ---------- SDP ayarları ---------- */

/**
 * Opus'u düşük bant / kayıplı ağ için ayarlar ve RED'i öne alır.
 * fmtp parametreleri bu tarafın *almak* istediği akışı tanımlar; iki taraf da
 * kendi SDP'sini düzenlediği için ayarlar iki yönde de geçerli olur.
 */
export function tuneSdp(sdp: string): string {
  const lines = sdp.split(/\r\n/);
  const opusPt = lines
    .map((l) => /^a=rtpmap:(\d+) opus\/48000/i.exec(l)?.[1])
    .find(Boolean);
  if (!opusPt) return sdp;
  const redPt = lines.map((l) => /^a=rtpmap:(\d+) red\/48000/i.exec(l)?.[1]).find(Boolean);
  const want: Record<string, string> = {
    minptime: "10",
    useinbandfec: "1",
    usedtx: "1",
    stereo: "0",
    "sprop-stereo": "0",
    maxaveragebitrate: "40000",
    maxplaybackrate: "48000",
    cbr: "0",
  };
  let hasFmtp = false;
  const out = lines.map((l) => {
    if (l.startsWith(`a=fmtp:${opusPt} `)) {
      hasFmtp = true;
      const params = Object.fromEntries(
        l
          .slice(`a=fmtp:${opusPt} `.length)
          .split(";")
          .map((kv) => kv.trim().split("="))
          .filter((kv) => kv[0]),
      );
      const merged = { ...params, ...want };
      return `a=fmtp:${opusPt} ${Object.entries(merged)
        .map(([k, v]) => `${k}=${v}`)
        .join(";")}`;
    }
    if (redPt && l.startsWith("m=audio ")) {
      // RED (yedekli Opus) önce: kayıpta bir önceki paketi de taşır
      const parts = l.split(" ");
      const head = parts.slice(0, 3);
      const pts = parts.slice(3).filter((p) => p !== redPt);
      return [...head, redPt, ...pts].join(" ");
    }
    return l;
  });
  if (!hasFmtp) {
    const idx = out.findIndex((l) => l.startsWith(`a=rtpmap:${opusPt} `));
    out.splice(
      idx + 1,
      0,
      `a=fmtp:${opusPt} ${Object.entries(want)
        .map(([k, v]) => `${k}=${v}`)
        .join(";")}`,
    );
  }
  return out.join("\r\n");
}

/* ---------- Motor ---------- */

type Pending = { callId: string; sdp: string; fromDeviceId: string; peerKey: string; peer: CallPeer };

export class CallEngine {
  private deps: CallDeps;
  private me: DeviceKey | null = null;
  private state: CallState = IDLE;
  private listeners = new Set<(s: CallState) => void>();
  private polling = false;
  private pollAbort: AbortController | null = null;
  private cursor = -1;

  private pc: RtcPeer | null = null;
  private local: RtcStream | null = null;
  private pending: Pending | null = null;
  private peerDeviceId: string | null = null;
  private peerKey: string | null = null;
  private lateCandidates: IceCand[] = [];
  private remoteCandidates: IceCand[] = [];
  private gatherDone = false;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private giveUpTimer: ReturnType<typeof setTimeout> | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private lastBytes: { at: number; bytes: number } | null = null;
  private restarting = false;
  /** Karşı cihaz belli ve görüşme sunucuda aktif: adaylar anında gönderilebilir */
  private canTrickle = false;
  /** Arama kimliği sunucudan dönmeden gelen sinyaller (hızlı yanıt / ret) */
  private early: CallSignal[] = [];

  constructor(deps: CallDeps) {
    this.deps = deps;
  }

  /* --- durum --- */

  get snapshot() {
    return this.state;
  }

  subscribe(cb: (s: CallState) => void) {
    this.listeners.add(cb);
    cb(this.state);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private set(patch: Partial<CallState>) {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l(this.state);
  }

  get busy() {
    return this.state.phase !== "idle" && this.state.phase !== "ended";
  }

  /* --- sinyal döngüsü --- */

  /** Gelen aramaları dinlemeye başlar (oturum açıkken). */
  start(me: DeviceKey) {
    if (this.me?.deviceId !== me.deviceId) this.cursor = -1;
    this.me = me;
    if (this.polling) return;
    this.polling = true;
    void this.loop();
  }

  /** Dinlemeyi durdurur (çıkış, arka plan). Süren görüşmeyi kapatmaz. */
  stop() {
    this.polling = false;
    this.pollAbort?.abort();
    this.pollAbort = null;
  }

  private async loop() {
    let backoff = 1000;
    while (this.polling && this.me) {
      const me = this.me;
      const ctrl = new AbortController();
      this.pollAbort = ctrl;
      try {
        const r = await this.deps.http.poll(me.deviceId, this.cursor, ctrl.signal);
        if (!this.polling) break;
        if (r.status === 401 || r.status === 409) {
          this.polling = false;
          break;
        }
        if (!r.ok) throw new Error(r.data.error ?? "poll");
        backoff = 1000;
        this.cursor = r.data.cursor;
        for (const s of r.data.signals) await this.handle(s).catch(() => undefined);
      } catch {
        if (!this.polling) break;
        await new Promise((res) => setTimeout(res, backoff));
        backoff = Math.min(backoff * 2, 8000);
      }
    }
  }

  private open(s: CallSignal) {
    if (!this.me) return null;
    const text = this.deps.crypto.decrypt(s, this.me);
    if (!text) return null;
    try {
      return JSON.parse(text) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  private async handle(s: CallSignal) {
    const current = this.state.callId;
    if (this.state.phase === "outgoing" && !current && s.kind !== "offer") {
      this.early.push(s);
      return;
    }
    switch (s.kind) {
      case "offer": {
        const caller = s.meta?.caller as CallPeer | undefined;
        if (!caller || !s.fromDeviceId || !s.senderPublicKey) return;
        if (this.busy) {
          if (current !== s.callId) await this.deps.http.end(s.callId, "busy");
          return;
        }
        const body = this.open(s);
        if (!body || typeof body.sdp !== "string") return;
        this.pending = {
          callId: s.callId,
          sdp: body.sdp,
          fromDeviceId: s.fromDeviceId,
          peerKey: s.senderPublicKey,
          peer: caller,
        };
        this.set({ ...IDLE, phase: "incoming", callId: s.callId, peer: caller, direction: "in" });
        return;
      }
      case "answer": {
        if (s.callId !== current || this.state.phase !== "outgoing" || !this.pc) return;
        const body = this.open(s);
        if (!body || typeof body.sdp !== "string" || !s.fromDeviceId || !s.senderPublicKey) return;
        this.peerDeviceId = s.fromDeviceId;
        this.peerKey = s.senderPublicKey;
        this.set({ phase: "connecting" });
        await this.pc.setRemoteDescription({ type: "answer", sdp: body.sdp });
        await this.flushRemoteCandidates();
        this.canTrickle = true;
        const late = this.lateCandidates.splice(0);
        for (const c of late) void this.sendSignal("ice", c);
        return;
      }
      case "ice": {
        if (s.callId !== current || !this.pc) return;
        const body = this.open(s);
        if (!body || typeof body.candidate !== "string") return;
        const cand = body as unknown as IceCand;
        if (!this.pc.remoteDescription) this.remoteCandidates.push(cand);
        else await this.pc.addIceCandidate(cand).catch(() => undefined);
        return;
      }
      case "restart": {
        // Arayan ağ değişikliğinde yeni teklif gönderdi
        if (s.callId !== current || !this.pc) return;
        const body = this.open(s);
        if (!body || typeof body.sdp !== "string") return;
        await this.pc.setRemoteDescription({ type: "offer", sdp: body.sdp });
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription({ type: "answer", sdp: tuneSdp(answer.sdp ?? "") });
        await this.sendSignal("restart-answer", { sdp: this.pc.localDescription?.sdp });
        return;
      }
      case "restart-answer": {
        if (s.callId !== current || !this.pc) return;
        const body = this.open(s);
        if (!body || typeof body.sdp !== "string") return;
        await this.pc.setRemoteDescription({ type: "answer", sdp: body.sdp });
        this.restarting = false;
        return;
      }
      case "answered-elsewhere": {
        if (s.callId === current && this.state.phase === "incoming") {
          this.teardown("Başka bir cihazda cevaplandı");
        }
        return;
      }
      case "end": {
        if (s.callId !== current) {
          if (this.pending?.callId === s.callId) this.pending = null;
          return;
        }
        const status = String(s.meta?.status ?? "ended");
        if (this.state.phase === "ended") return;
        this.teardown(END_TEXT[status] ?? END_TEXT.ended);
        return;
      }
    }
  }

  /* --- WebRTC kurulumu --- */

  private async preparePeer() {
    const ice = await this.deps.http.ice();
    this.canTrickle = false;
    const pc = this.deps.createPeer({
      iceServers: ice.iceServers,
      iceCandidatePoolSize: 2,
      bundlePolicy: "max-bundle",
      rtcpMuxPolicy: "require",
      iceTransportPolicy: "all",
    });
    this.pc = pc;
    this.gatherDone = false;
    this.lateCandidates = [];
    this.remoteCandidates = [];

    pc.addEventListener("icecandidate", ((e: { candidate: IceCand | null }) => {
      if (!e.candidate) {
        this.gatherDone = true;
        return;
      }
      const c: IceCand = {
        candidate: e.candidate.candidate,
        sdpMid: e.candidate.sdpMid ?? null,
        sdpMLineIndex: e.candidate.sdpMLineIndex ?? null,
      };
      if (!c.candidate) return;
      // Teklif/yanıt gönderildikten sonra gelen adaylar ayrı iletilir
      if (this.canTrickle) void this.sendSignal("ice", c);
      else this.lateCandidates.push(c);
    }) as never);
    pc.addEventListener("icegatheringstatechange", (() => {
      if (pc.iceGatheringState === "complete") this.gatherDone = true;
    }) as never);
    pc.addEventListener("track", ((e: { streams?: unknown[] }) => {
      const stream = e.streams?.[0];
      if (stream) this.deps.onRemoteStream?.(stream);
    }) as never);
    const onConn = () => this.onConnectionChange();
    pc.addEventListener("iceconnectionstatechange", onConn as never);
    pc.addEventListener("connectionstatechange", onConn as never);

    const local = await this.deps.getUserMedia();
    this.local = local;
    for (const t of local.getAudioTracks()) {
      const sender = pc.addTrack(t, local);
      void this.tuneSender(sender, 40_000);
    }
    return pc;
  }

  private async tuneSender(sender: RtcSender, maxBitrate: number) {
    try {
      const p = sender.getParameters();
      const encodings = p.encodings?.length ? p.encodings : [{}];
      encodings[0] = { ...encodings[0], maxBitrate, priority: "high", networkPriority: "high" };
      await sender.setParameters({ ...p, encodings });
    } catch {
      // Bazı platformlar desteklemez; Opus yine kendi uyarlamasını yapar
    }
  }

  /** ICE toplamayı kısa süre bekler: teklif adaylarla birlikte tek seferde gider. */
  private async waitGather() {
    const start = Date.now();
    while (!this.gatherDone && Date.now() - start < GATHER_WAIT_MS) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  private async flushRemoteCandidates() {
    if (!this.pc) return;
    const list = this.remoteCandidates.splice(0);
    for (const c of list) await this.pc.addIceCandidate(c).catch(() => undefined);
  }

  private async sendSignal(kind: "answer" | "ice" | "restart" | "restart-answer", payload: unknown) {
    const callId = this.state.callId;
    if (!callId || !this.me || !this.peerDeviceId || !this.peerKey) return;
    const [env] = this.deps.crypto.encryptFor(
      [{ id: this.peerDeviceId, publicKey: this.peerKey }],
      JSON.stringify(payload),
      this.me,
    );
    return this.deps.http.signal(callId, {
      deviceId: this.me.deviceId,
      toDeviceId: this.peerDeviceId,
      kind,
      nonce: env.nonce,
      ciphertext: env.ciphertext,
    });
  }

  /* --- kullanıcı eylemleri --- */

  /** Sesli arama başlatır. Hata metniyle döner (başarılıysa null). */
  async call(peer: CallPeer): Promise<string | null> {
    if (!this.me) return "Şifreli mesajlaşma henüz hazır değil";
    if (this.busy) return "Zaten bir görüşmedesin";
    this.early = [];
    this.set({ ...IDLE, phase: "outgoing", peer, direction: "out" });
    try {
      const pc = await this.preparePeer();
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: false });
      await pc.setLocalDescription({ type: "offer", sdp: tuneSdp(offer.sdp ?? "") });
      await this.waitGather();
      const sdp = pc.localDescription?.sdp ?? "";
      let lastError = "Arama başlatılamadı";
      for (let attempt = 0; attempt < 2; attempt++) {
        const devices = await this.deps.http.devices(peer.id);
        if (!devices.length) {
          lastError = "Karşı taraf henüz şifreli mesajlaşmayı açmadı";
          break;
        }
        const offers = this.deps.crypto.encryptFor(devices, JSON.stringify({ sdp }), this.me);
        const r = await this.deps.http.start({ calleeId: peer.id, deviceId: this.me.deviceId, offers });
        if (r.ok) {
          if (this.state.phase !== "outgoing") {
            // Bu sırada kullanıcı kapattı
            await this.deps.http.end(r.data.id, "cancel");
            return null;
          }
          this.set({ callId: r.data.id });
          const early = this.early.splice(0).filter((x) => x.callId === r.data.id);
          for (const x of early) await this.handle(x).catch(() => undefined);
          return null;
        }
        lastError = r.data.error ?? lastError;
        if (r.data.busy) {
          this.teardown(END_TEXT.busy);
          return null;
        }
        if (!(r.status === 409 && r.data.stale)) break;
      }
      this.teardown(null);
      return lastError;
    } catch (e) {
      this.teardown(null);
      return micError(e);
    }
  }

  async accept(): Promise<string | null> {
    const p = this.pending;
    if (!p || this.state.phase !== "incoming" || this.state.callId !== p.callId) return null;
    this.pending = null;
    this.peerDeviceId = null;
    this.peerKey = p.peerKey;
    this.set({ phase: "connecting" });
    try {
      const pc = await this.preparePeer();
      await pc.setRemoteDescription({ type: "offer", sdp: p.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription({ type: "answer", sdp: tuneSdp(answer.sdp ?? "") });
      await this.waitGather();
      this.peerDeviceId = p.fromDeviceId;
      const r = await this.sendSignal("answer", { sdp: pc.localDescription?.sdp });
      if (!r || !r.ok) {
        this.teardown(r?.data.error ?? "Arama sona erdi");
        return null;
      }
      this.canTrickle = true;
      const late = this.lateCandidates.splice(0);
      for (const c of late) void this.sendSignal("ice", c);
      return null;
    } catch (e) {
      const id = p.callId;
      this.teardown(null);
      void this.deps.http.end(id, "failed");
      return micError(e);
    }
  }

  decline() {
    const id = this.state.callId;
    if (this.state.phase !== "incoming" || !id) return;
    this.pending = null;
    void this.deps.http.end(id, "decline");
    this.teardown(null);
  }

  hangup() {
    const id = this.state.callId;
    const phase = this.state.phase;
    if (phase === "idle" || phase === "ended") return;
    if (id) void this.deps.http.end(id, phase === "outgoing" ? "cancel" : "hangup");
    this.teardown(phase === "outgoing" ? null : END_TEXT.ended);
  }

  setMuted(muted: boolean) {
    for (const t of this.local?.getAudioTracks() ?? []) t.enabled = !muted;
    this.set({ muted });
  }

  /** Bitiş ekranını kapatır */
  dismiss() {
    if (this.state.phase === "ended") this.set(IDLE);
  }

  /** Ağ değiştiğinde (çevrimiçi oldu / Wi-Fi ↔ hücresel) çağrılır */
  networkChanged() {
    if (this.pc && this.state.direction === "out" && ["active", "reconnecting", "connecting"].includes(this.state.phase)) {
      void this.restartIce();
    }
  }

  /* --- bağlantı izleme / kurtarma --- */

  private onConnectionChange() {
    const pc = this.pc;
    if (!pc) return;
    const ice = pc.iceConnectionState;
    const conn = pc.connectionState ?? ice;
    if (ice === "connected" || ice === "completed" || conn === "connected") {
      this.clearRecovery();
      this.restarting = false;
      this.set({ phase: "active", connectedAt: this.state.connectedAt ?? Date.now() });
      this.startStats();
      return;
    }
    if (ice === "disconnected" || ice === "failed" || conn === "failed") {
      if (this.state.phase === "active") this.set({ phase: "reconnecting" });
      if (!this.giveUpTimer) {
        this.giveUpTimer = setTimeout(() => {
          const id = this.state.callId;
          if (id) void this.deps.http.end(id, "failed");
          this.teardown("Bağlantı koptu");
        }, GIVE_UP_MS);
      }
      // Kontrol eden taraf (arayan) yeniden başlatır; çakışma olmaz
      if (this.state.direction === "out" && !this.restartTimer) {
        const wait = ice === "failed" || conn === "failed" ? 0 : RESTART_AFTER_MS;
        this.restartTimer = setTimeout(() => {
          this.restartTimer = null;
          void this.restartIce();
        }, wait);
      }
    }
  }

  private async restartIce() {
    const pc = this.pc;
    if (!pc || !this.peerDeviceId || this.restarting) return;
    this.restarting = true;
    try {
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription({ type: "offer", sdp: tuneSdp(offer.sdp ?? "") });
      await this.waitGatherShort();
      await this.sendSignal("restart", { sdp: pc.localDescription?.sdp });
    } catch {
      // bir sonraki durum değişiminde tekrar denenir
    } finally {
      setTimeout(() => {
        this.restarting = false;
        const st = this.pc?.iceConnectionState;
        if (this.pc && st !== "connected" && st !== "completed") void this.restartIce();
      }, 6000);
    }
  }

  private async waitGatherShort() {
    const start = Date.now();
    while (this.pc && this.pc.iceGatheringState !== "complete" && Date.now() - start < 800) {
      await new Promise((r) => setTimeout(r, 50));
    }
  }

  private clearRecovery() {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    if (this.giveUpTimer) clearTimeout(this.giveUpTimer);
    this.restartTimer = null;
    this.giveUpTimer = null;
  }

  /** 2 sn'de bir kalite ölçer; kayıp/gecikme yüksekse gönderim hızını düşürür. */
  private startStats() {
    if (this.statsTimer) return;
    let level: "high" | "low" | null = null;
    this.statsTimer = setInterval(async () => {
      const pc = this.pc;
      if (!pc) return;
      try {
        const report = await pc.getStats();
        let rtt: number | null = null;
        let lost: number | null = null;
        let bytes = 0;
        let relay = false;
        let selectedPair: string | null = null;
        const candTypes = new Map<string, string>();
        const pairs = new Map<string, Record<string, unknown>>();
        report.forEach((s) => {
          if (s.type === "remote-inbound-rtp" && s.kind === "audio") {
            if (typeof s.roundTripTime === "number") rtt = s.roundTripTime * 1000;
            if (typeof s.fractionLost === "number") lost = s.fractionLost * 100;
          }
          if (s.type === "inbound-rtp" && s.kind === "audio" && typeof s.bytesReceived === "number") {
            bytes += s.bytesReceived;
          }
          if (s.type === "transport" && typeof s.selectedCandidatePairId === "string") {
            selectedPair = s.selectedCandidatePairId;
          }
          if (s.type === "candidate-pair") pairs.set(String(s.id), s);
          if (s.type === "local-candidate") candTypes.set(String(s.id), String(s.candidateType));
        });
        let pair: Record<string, unknown> | undefined = selectedPair ? pairs.get(selectedPair) : undefined;
        if (!pair) {
          for (const p of pairs.values()) {
            if (p.nominated && p.state === "succeeded") pair = p;
          }
        }
        if (pair) {
          relay = candTypes.get(String(pair.localCandidateId)) === "relay";
          if (rtt == null && typeof pair.currentRoundTripTime === "number") rtt = pair.currentRoundTripTime * 1000;
        }
        const now = Date.now();
        let kbps: number | null = null;
        if (this.lastBytes && now > this.lastBytes.at) {
          kbps = Math.max(0, ((bytes - this.lastBytes.bytes) * 8) / (now - this.lastBytes.at));
        }
        this.lastBytes = { at: now, bytes };
        const r = rtt as number | null;
        const l = lost as number | null;
        const quality: 1 | 2 | 3 =
          (l != null && l > 12) || (r != null && r > 600) ? 1 : (l != null && l > 4) || (r != null && r > 300) ? 2 : 3;
        this.set({ quality, stats: { rttMs: r, lossPct: l, kbps, relay } });
        // Zor ağda daha düşük hız + daha fazla FEC payı; düzelince geri al
        const next = quality === 1 ? "low" : quality === 3 ? "high" : level;
        if (next && next !== level) {
          level = next;
          for (const s of pc.getSenders()) {
            if (s.track?.kind === "audio") void this.tuneSender(s, next === "low" ? 16_000 : 40_000);
          }
        }
      } catch {
        // istatistik alınamadı
      }
    }, 2000);
  }

  private teardown(endText: string | null) {
    this.clearRecovery();
    if (this.statsTimer) clearInterval(this.statsTimer);
    this.statsTimer = null;
    this.lastBytes = null;
    for (const t of this.local?.getTracks() ?? []) t.stop();
    this.local = null;
    try {
      this.pc?.close();
    } catch {
      // zaten kapalı
    }
    this.pc = null;
    this.peerDeviceId = null;
    this.peerKey = null;
    this.restarting = false;
    this.canTrickle = false;
    this.lateCandidates = [];
    this.remoteCandidates = [];
    if (endText) this.set({ phase: "ended", endText, muted: false });
    else this.set(IDLE);
  }
}

function micError(e: unknown) {
  const name = (e as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return "Mikrofon izni gerekli";
  if (name === "NotFoundError") return "Mikrofon bulunamadı";
  return e instanceof Error ? e.message : "Arama başlatılamadı";
}
