"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AtSign,
  Camera,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { readableOn, StoryOverlayView } from "./StoryOverlayView";
import { uploadFile, type SocialUser, type StoryOverlay } from "./types";

const COLORS = [
  "#FFFFFF",
  "#111111",
  "#CC3F6C",
  "#F2545B",
  "#F5A524",
  "#FFE14D",
  "#4CD07D",
  "#12925C",
  "#2F6FE0",
  "#6A4FE0",
  "#B44FE0",
];
const TEXT_STYLES = ["plain", "solid", "soft"] as const;
const MAX_RECORD_SEC = 30;

type Media = { file: File; url: string; type: "image" | "video" };
type TextDraft = { id?: string; text: string; color: string; style: (typeof TEXT_STYLES)[number] };

const newId = () => Math.random().toString(36).slice(2, 10);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Instagram tarzı hikaye oluşturucu (web): kamera/galeri → yazı, konum, etiket → paylaş. */
export function StoryEditor({
  me,
  onClose,
  onShared,
}: {
  me: { name: string; avatarUrl: string | null };
  onClose: () => void;
  onShared: () => void;
}) {
  const [media, setMedia] = useState<Media | null>(null);
  const [overlays, setOverlays] = useState<StoryOverlay[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<TextDraft | null>(null);
  const [panel, setPanel] = useState<"location" | "mention" | null>(null);
  const [camera, setCamera] = useState(false);
  const [muted, setMuted] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    id: string;
    start: StoryOverlay;
    startPts: Array<{ x: number; y: number }>;
    moved: boolean;
    wasSelected: boolean;
  } | null>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    return () => {
      if (media) URL.revokeObjectURL(media.url);
    };
  }, [media]);

  const pickFile = (file: File | null | undefined) => {
    if (!file) return;
    const type = file.type.startsWith("video/") ? "video" : file.type.startsWith("image/") ? "image" : null;
    if (!type) {
      setError("Fotoğraf ya da video seç");
      return;
    }
    // Büyük dosyalar yüklemeden önce küçültülür; yalnızca aşırı büyükleri reddet
    if (file.size > (type === "video" ? 500 : 60) * 1024 * 1024) {
      setError(type === "video" ? "Video çok büyük (en fazla 500 MB)" : "Görsel çok büyük");
      return;
    }
    setError(null);
    setCamera(false);
    setMedia({ file, url: URL.createObjectURL(file), type });
  };

  const update = useCallback((id: string, patch: Partial<StoryOverlay>) => {
    setOverlays((prev) => prev.map((o) => (o.id === id ? ({ ...o, ...patch } as StoryOverlay) : o)));
  }, []);

  // --- Sürükle / iki parmakla büyüt-döndür ---
  function onOverlayDown(e: React.PointerEvent<HTMLDivElement>, o: StoryOverlay) {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const wasSelected = selected === o.id;
    setSelected(o.id);
    setOverlays((prev) => [...prev.filter((x) => x.id !== o.id), o]);
    gesture.current = {
      id: o.id,
      start: o,
      startPts: [...pointers.current.values()],
      moved: false,
      wasSelected,
    };
  }

  function onFrameMove(e: React.PointerEvent) {
    const gst = gesture.current;
    const frame = frameRef.current;
    if (!gst || !frame || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = frame.getBoundingClientRect();
    const pts = [...pointers.current.values()];
    if (pts.length !== gst.startPts.length) {
      const cur = overlays.find((x) => x.id === gst.id) ?? gst.start;
      gesture.current = { ...gst, start: cur, startPts: pts };
      return;
    }
    const dx = pts[0].x - gst.startPts[0].x;
    const dy = pts[0].y - gst.startPts[0].y;
    if (Math.abs(dx) + Math.abs(dy) > 4) gst.moved = true;
    if (pts.length >= 2) {
      const d0 = Math.hypot(gst.startPts[1].x - gst.startPts[0].x, gst.startPts[1].y - gst.startPts[0].y);
      const d1 = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const a0 = Math.atan2(gst.startPts[1].y - gst.startPts[0].y, gst.startPts[1].x - gst.startPts[0].x);
      const a1 = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
      let rot = gst.start.rotation + ((a1 - a0) * 180) / Math.PI;
      if (rot > 180) rot -= 360;
      if (rot < -180) rot += 360;
      update(gst.id, {
        size: clamp((gst.start.size * d1) / Math.max(d0, 1), 0.03, 0.2),
        rotation: rot,
      });
      return;
    }
    update(gst.id, {
      x: clamp(gst.start.x + dx / rect.width, 0, 1),
      y: clamp(gst.start.y + dy / rect.height, 0, 1),
    });
  }

  function onFrameUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    const gst = gesture.current;
    if (!gst) return;
    if (pointers.current.size === 0) {
      // Seçili yazıya yeniden dokunmak düzenleyiciyi açar
      const o = overlays.find((x) => x.id === gst.id);
      if (!gst.moved && gst.wasSelected && o?.type === "text") {
        setTextDraft({ id: o.id, text: o.text, color: o.color, style: o.style });
      }
      gesture.current = null;
    } else {
      const cur = overlays.find((x) => x.id === gst.id) ?? gst.start;
      gesture.current = { ...gst, start: cur, startPts: [...pointers.current.values()] };
    }
  }

  function onWheel(e: React.WheelEvent) {
    if (!selected) return;
    const o = overlays.find((x) => x.id === selected);
    if (!o) return;
    update(o.id, { size: clamp(o.size * (e.deltaY < 0 ? 1.06 : 0.94), 0.03, 0.2) });
  }

  const sel = overlays.find((o) => o.id === selected) ?? null;

  function finishText(d: TextDraft) {
    setTextDraft(null);
    const text = d.text.trim();
    if (d.id) {
      setOverlays((prev) =>
        text
          ? prev.map((o) =>
              o.id === d.id && o.type === "text" ? { ...o, text, color: d.color, style: d.style } : o,
            )
          : prev.filter((o) => o.id !== d.id),
      );
    } else if (text) {
      const id = newId();
      setOverlays((prev) => [
        ...prev,
        { id, type: "text", text, color: d.color, style: d.style, x: 0.5, y: 0.42, size: 0.075, rotation: 0 },
      ]);
      setSelected(id);
    }
  }

  async function share() {
    if (!media || sharing) return;
    setSharing(true);
    setError(null);
    try {
      const url = await uploadFile(media.file, "stories", (r) => setProgress(r));
      const res = await fetch("/api/social/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl: url,
          mediaType: media.type,
          overlays: overlays.map((o) => ({
            ...o,
            x: Number(o.x.toFixed(4)),
            y: Number(o.y.toFixed(4)),
            size: Number(o.size.toFixed(4)),
            rotation: Math.round(o.rotation),
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Hikaye paylaşılamadı");
      onShared();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hikaye paylaşılamadı");
    } finally {
      setSharing(false);
      setProgress(null);
    }
  }

  function back() {
    if (overlays.length && !window.confirm("Düzenlemeler silinsin mi?")) return;
    setMedia(null);
    setOverlays([]);
    setSelected(null);
  }

  return (
    <div className="fixed inset-0 z-[2600] flex flex-col items-center justify-center gap-3 bg-black/95 p-0 sm:p-4">
      <div
        ref={frameRef}
        className="relative aspect-[9/16] w-[min(100vw,calc((100dvh-84px)*9/16))] overflow-hidden bg-[#141414] sm:rounded-[18px]"
        style={{ containerType: "size", touchAction: "none" }}
        onPointerMove={onFrameMove}
        onPointerUp={onFrameUp}
        onPointerCancel={onFrameUp}
        onWheel={onWheel}
        onPointerDown={() => setSelected(null)}
      >
        {media ? (
          <>
            {media.type === "video" ? (
              <video
                src={media.url}
                className="absolute inset-0 h-full w-full object-cover"
                autoPlay
                loop
                playsInline
                muted={muted}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={media.url} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
            )}
            {overlays.map((o) => (
              <StoryOverlayView
                key={o.id}
                overlay={o}
                interactive
                selected={selected === o.id}
                onPointerDown={(e) => onOverlayDown(e, o)}
              />
            ))}
            <div
              className={`absolute inset-x-3 top-3 z-30 flex items-start justify-between ${
                textDraft || panel ? "hidden" : ""
              }`}
            >
              <RoundBtn label="Geri" onClick={back}>
                <ChevronLeft size={20} />
              </RoundBtn>
              <div className="flex gap-2">
                {media.type === "video" ? (
                  <RoundBtn label={muted ? "Sesi aç" : "Sesi kapat"} onClick={() => setMuted((m) => !m)}>
                    {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                  </RoundBtn>
                ) : null}
                <RoundBtn label="Yazı ekle" onClick={() => setTextDraft({ text: "", color: "#FFFFFF", style: "plain" })}>
                  <Type size={17} />
                </RoundBtn>
                <RoundBtn label="Konum ekle" onClick={() => setPanel("location")}>
                  <MapPin size={17} />
                </RoundBtn>
                <RoundBtn label="Kişi etiketle" onClick={() => setPanel("mention")}>
                  <AtSign size={17} />
                </RoundBtn>
              </div>
            </div>

            {sel && !textDraft && !panel ? (
              <div
                className="absolute inset-x-0 bottom-4 z-30 mx-auto flex w-max items-center gap-1 rounded-full bg-black/60 p-1 text-white backdrop-blur"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <ToolBtn label="Küçült" onClick={() => update(sel.id, { size: clamp(sel.size * 0.88, 0.03, 0.2) })}>
                  <Minus size={15} />
                </ToolBtn>
                <ToolBtn label="Büyüt" onClick={() => update(sel.id, { size: clamp(sel.size * 1.12, 0.03, 0.2) })}>
                  <Plus size={15} />
                </ToolBtn>
                <ToolBtn label="Sola döndür" onClick={() => update(sel.id, { rotation: Math.max(-180, sel.rotation - 10) })}>
                  <RotateCcw size={15} />
                </ToolBtn>
                <ToolBtn label="Sağa döndür" onClick={() => update(sel.id, { rotation: Math.min(180, sel.rotation + 10) })}>
                  <RotateCw size={15} />
                </ToolBtn>
                {sel.type === "text" ? (
                  <ToolBtn
                    label="Düzenle"
                    onClick={() => setTextDraft({ id: sel.id, text: sel.text, color: sel.color, style: sel.style })}
                  >
                    <Type size={15} />
                  </ToolBtn>
                ) : null}
                <ToolBtn
                  label="Sil"
                  onClick={() => {
                    setOverlays((prev) => prev.filter((o) => o.id !== sel.id));
                    setSelected(null);
                  }}
                >
                  <Trash2 size={15} />
                </ToolBtn>
              </div>
            ) : null}
          </>
        ) : camera ? (
          <WebCamera onCaptured={pickFile} onCancel={() => setCamera(false)} onError={setError} />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-8 text-center text-white">
            <p className="font-display text-[26px] leading-tight">Hikaye oluştur</p>
            <p className="mb-3 text-sm text-white/65">
              Fotoğraf ya da video çek veya galeriden seç. 24 saat görünür.
            </p>
            <button
              type="button"
              onClick={() => setCamera(true)}
              className="flex h-12 w-56 items-center justify-center gap-2 rounded-full bg-white font-semibold text-[#15171a]"
            >
              <Camera size={18} /> Kamerayla çek
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-12 w-56 items-center justify-center gap-2 rounded-full border border-white/40 font-semibold text-white"
            >
              <ImageIcon size={18} /> Galeriden seç
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
        )}

        {!media && !camera ? (
          <div className="absolute left-3 top-3 z-30">
            <RoundBtn label="Kapat" onClick={onClose}>
              <X size={20} />
            </RoundBtn>
          </div>
        ) : null}

        {textDraft ? <TextPanel initial={textDraft} onDone={finishText} /> : null}
        {panel === "location" ? (
          <LocationPanel
            onClose={() => setPanel(null)}
            onPick={(p) => {
              setPanel(null);
              const id = newId();
              setOverlays((prev) => [
                ...prev.filter((o) => o.type !== "location"),
                { id, type: "location", label: p.label, lat: p.lat, lng: p.lng, x: 0.5, y: 0.62, size: 0.06, rotation: 0 },
              ]);
              setSelected(id);
            }}
          />
        ) : null}
        {panel === "mention" ? (
          <MentionPanel
            onClose={() => setPanel(null)}
            onPick={(u) => {
              setPanel(null);
              const id = newId();
              setOverlays((prev) => [
                ...prev,
                { id, type: "mention", username: u.username, userId: u.id, x: 0.5, y: 0.72, size: 0.06, rotation: 0 },
              ]);
              setSelected(id);
            }}
          />
        ) : null}
      </div>

      <div className="flex h-[60px] w-[min(100vw,calc((100dvh-84px)*9/16))] items-center justify-end gap-3 px-3">
        {error ? <p className="mr-auto line-clamp-2 text-sm font-semibold text-[#ff8a8a]">{error}</p> : null}
        {media ? (
          <button
            type="button"
            onClick={() => void share()}
            disabled={sharing}
            className="flex h-11 items-center gap-2 rounded-full bg-white pl-1.5 pr-3.5 font-bold text-[#15171a] disabled:opacity-70"
          >
            <Avatar name={me.name} src={me.avatarUrl} size={28} />
            {progress !== null && progress < 1 ? `Hazırlanıyor %${Math.round(progress * 100)}` : "Hikayene ekle"}
            {sharing ? <Loader2 size={16} className="animate-spin" /> : <ChevronRight size={17} />}
          </button>
        ) : null}
      </div>
    </div>
  );
}

function RoundBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full bg-black/40 text-white transition hover:bg-black/60"
    >
      {children}
    </button>
  );
}

function ToolBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-full transition hover:bg-white/15"
    >
      {children}
    </button>
  );
}

/** Tarayıcı kamerası: fotoğraf (canvas) ve video (MediaRecorder). */
function WebCamera({
  onCaptured,
  onCancel,
  onError,
}: {
  onCaptured: (file: File) => void;
  onCancel: () => void;
  onError: (msg: string | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      onError("Tarayıcın kamerayı desteklemiyor, galeriden seç");
      onCancel();
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: mode === "video",
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => undefined);
        }
      })
      .catch(() => {
        onError("Kameraya erişilemedi. İzin verip tekrar dene ya da galeriden seç.");
        onCancel();
      });
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [facing, mode, onCancel, onError]);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const t = window.setInterval(() => {
      const sec = Math.floor((Date.now() - started) / 1000);
      setSeconds(sec);
      if (sec >= MAX_RECORD_SEC) recorderRef.current?.stop();
    }, 250);
    return () => window.clearInterval(t);
  }, [recording]);

  function takePhoto() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    // 9:16 kırp
    const vw = v.videoWidth;
    const vh = v.videoHeight;
    const targetRatio = 9 / 16;
    let sw = vw;
    let sh = vh;
    if (vw / vh > targetRatio) sw = vh * targetRatio;
    else sh = vw / targetRatio;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(sw);
    canvas.height = Math.round(sh);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) onCaptured(new File([blob], "story.jpg", { type: "image/jpeg" }));
      },
      "image/jpeg",
      0.88,
    );
  }

  function toggleRecord() {
    const stream = streamRef.current;
    if (!stream) return;
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    const type = ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    );
    if (!type) {
      onError("Tarayıcın video kaydını desteklemiyor");
      return;
    }
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 2_500_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => {
      setRecording(false);
      const base = type.split(";")[0];
      const blob = new Blob(chunks, { type: base });
      if (blob.size) onCaptured(new File([blob], base === "video/mp4" ? "story.mp4" : "story.webm", { type: base }));
    };
    recorderRef.current = rec;
    rec.start(500);
    setSeconds(0);
    setRecording(true);
  }

  return (
    <div className="absolute inset-0">
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }}
        playsInline
        muted
      />
      <div className="absolute inset-x-3 top-3 z-30 flex items-center justify-between">
        <RoundBtn label="Geri" onClick={onCancel}>
          <X size={20} />
        </RoundBtn>
        {recording ? (
          <span className="flex h-8 items-center gap-2 rounded-full bg-black/45 px-3 text-sm font-bold tabular-nums text-white">
            <span className="h-2 w-2 rounded-full bg-[#F2545B]" />
            0:{String(seconds).padStart(2, "0")} / 0:{MAX_RECORD_SEC}
          </span>
        ) : null}
      </div>
      <div className="absolute inset-x-0 bottom-5 z-30 flex flex-col items-center gap-3">
        <div className="flex gap-5 text-[12.5px] font-bold tracking-wider">
          {(
            [
              ["photo", "FOTOĞRAF"],
              ["video", "VİDEO"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              disabled={recording}
              onClick={() => setMode(id)}
              className={mode === id ? "text-white" : "text-white/55"}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex w-full items-center justify-between px-8">
          <span className="h-11 w-11" />
          <button
            type="button"
            aria-label={mode === "photo" ? "Fotoğraf çek" : recording ? "Kaydı durdur" : "Video kaydet"}
            onClick={mode === "photo" ? takePhoto : toggleRecord}
            className="grid h-[76px] w-[76px] place-items-center rounded-full border-4 border-white"
          >
            <span
              className={`block transition-all ${
                recording ? "h-7 w-7 rounded-md" : "h-[60px] w-[60px] rounded-full"
              } ${mode === "video" ? "bg-[#F2545B]" : "bg-white"}`}
            />
          </button>
          <button
            type="button"
            aria-label="Kamerayı çevir"
            disabled={recording}
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            className="grid h-11 w-11 place-items-center rounded-xl border border-white/35 bg-black/35 text-white"
          >
            <RefreshCw size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}

function TextPanel({ initial, onDone }: { initial: TextDraft; onDone: (d: TextDraft) => void }) {
  const [text, setText] = useState(initial.text);
  const [color, setColor] = useState(initial.color);
  const [style, setStyle] = useState(initial.style);
  const solid = style === "solid";
  const soft = style === "soft";
  const done = () => onDone({ id: initial.id, text, color, style });
  return (
    <div
      className="absolute inset-0 z-40 flex flex-col bg-black/60 backdrop-blur-[2px]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between p-4">
        <button
          type="button"
          aria-label="Yazı arka planı"
          onClick={() => setStyle(TEXT_STYLES[(TEXT_STYLES.indexOf(style) + 1) % TEXT_STYLES.length])}
          className={`grid h-9 w-9 place-items-center rounded-lg border-2 border-white text-[17px] font-extrabold ${
            style !== "plain" ? "bg-white text-[#111]" : "text-white"
          }`}
        >
          A
        </button>
        <button type="button" onClick={done} className="text-[17px] font-bold text-white">
          Bitti
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-6">
        <textarea
          autoFocus
          value={text}
          maxLength={200}
          rows={3}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              done();
            }
          }}
          placeholder="Bir şeyler yaz…"
          className="w-full resize-none rounded-xl bg-transparent text-center text-[28px] font-bold leading-tight outline-none placeholder:text-white/50"
          style={{
            color: solid ? readableOn(color) : color,
            background: solid ? color : soft ? "rgba(0,0,0,0.55)" : "transparent",
            padding: solid || soft ? "6px 14px" : 0,
          }}
        />
      </div>
      <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-4 pb-5">
        {COLORS.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={`Renk ${c}`}
            onClick={() => setColor(c)}
            className={`h-7 w-7 shrink-0 rounded-full border-2 border-white/90 transition ${
              color === c ? "scale-125 border-[3px]" : ""
            }`}
            style={{ background: c }}
          />
        ))}
      </div>
    </div>
  );
}

type Place = { label: string; hint: string; lat?: number; lng?: number; kind: "pin" | "zap" | "nav" };

function SheetShell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="absolute inset-x-0 bottom-0 z-40 flex max-h-[78%] min-h-[55%] flex-col rounded-t-[18px] bg-[var(--bg)] p-4 text-[var(--ink)]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="relative mb-3 flex items-center justify-center">
        <p className="font-bold">{title}</p>
        <button
          type="button"
          aria-label="Kapat"
          onClick={onClose}
          className="absolute right-0 grid h-8 w-8 place-items-center rounded-full bg-[var(--bg-sunken)]"
        >
          <X size={16} />
        </button>
      </div>
      {children}
    </div>
  );
}

function LocationPanel({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (p: { label: string; lat?: number; lng?: number }) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [nearby, setNearby] = useState<Place[]>([]);
  const [locating, setLocating] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const t = window.setTimeout(() => {
      fetch(`/api/geocode?q=${encodeURIComponent(term)}`)
        .then((r) => r.json())
        .then((d: { results?: Array<{ label: string; lat: number; lng: number }> }) =>
          setResults(
            (d.results ?? []).slice(0, 8).map((r) => ({
              label: r.label.split(",")[0].trim(),
              hint: r.label,
              lat: r.lat,
              lng: r.lng,
              kind: "pin" as const,
            })),
          ),
        )
        .catch(() => setResults([]));
    }, 300);
    return () => window.clearTimeout(t);
  }, [term]);

  function locate() {
    if (!navigator.geolocation) {
      setErr("Tarayıcın konumu desteklemiyor");
      return;
    }
    setErr(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        try {
          const d = await fetch(`/api/stations?lat=${lat}&lng=${lng}&radiusKm=3`).then((r) => r.json());
          const list: Place[] = (d.stations ?? []).slice(0, 8).map(
            (s: { title: string; brand: string; lat: number; lng: number }) => ({
              label: s.title,
              hint: `${s.brand} · şarj istasyonu`,
              lat: s.lat,
              lng: s.lng,
              kind: "zap" as const,
            }),
          );
          if (!list.length) setErr("Yakında şarj istasyonu bulunamadı; yer adını yazabilirsin");
          setNearby(list);
        } catch {
          setErr("Yakındaki yerler alınamadı");
        } finally {
          setLocating(false);
        }
      },
      () => {
        setErr("Konum izni gerekli");
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  const list = term.length >= 2 ? results : nearby;

  return (
    <SheetShell title="Konum ekle" onClose={onClose}>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3">
        <Search size={16} className="text-[var(--faint)]" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && term && onPick({ label: term.slice(0, 80) })}
          placeholder="Yer ara ya da yaz"
          className="flex-1 bg-transparent text-[15px] outline-none"
        />
      </label>
      <div className="mt-2 flex-1 overflow-y-auto">
        {term ? (
          <Row icon={<Plus size={16} />} title={`“${term}”`} hint="Bu adla ekle" onClick={() => onPick({ label: term.slice(0, 80) })} />
        ) : (
          <Row
            icon={locating ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
            title="Mevcut konumumu kullan"
            hint="Yakındaki şarj istasyonları"
            onClick={locate}
          />
        )}
        {err ? <p className="py-2 text-sm font-semibold text-[var(--danger)]">{err}</p> : null}
        {list.map((p, i) => (
          <Row
            key={`${p.label}-${i}`}
            icon={p.kind === "zap" ? <Zap size={16} /> : <MapPin size={16} />}
            title={p.label}
            hint={p.hint}
            onClick={() => onPick({ label: p.label.slice(0, 80), lat: p.lat, lng: p.lng })}
          />
        ))}
      </div>
    </SheetShell>
  );
}

function MentionPanel({ onClose, onPick }: { onClose: () => void; onPick: (u: SocialUser) => void }) {
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<SocialUser[]>([]);
  const term = q.trim().replace(/^@/, "");

  useEffect(() => {
    if (!term) return;
    const t = window.setTimeout(() => {
      fetch(`/api/social/users?q=${encodeURIComponent(term)}`)
        .then((r) => r.json())
        .then((d: { users?: SocialUser[] }) => setUsers(d.users ?? []))
        .catch(() => setUsers([]));
    }, 250);
    return () => window.clearTimeout(t);
  }, [term]);

  const list = term ? users : [];
  return (
    <SheetShell title="Kişi etiketle" onClose={onClose}>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3">
        <AtSign size={16} className="text-[var(--faint)]" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Kullanıcı ara"
          autoCapitalize="none"
          className="flex-1 bg-transparent text-[15px] outline-none"
        />
      </label>
      <div className="mt-2 flex-1 overflow-y-auto">
        {!list.length ? (
          <p className="py-6 text-center text-sm text-[var(--faint)]">
            {term ? "Kullanıcı bulunamadı" : "Etiketlemek istediğin kişinin adını yaz"}
          </p>
        ) : (
          list.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onPick(u)}
              className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-[var(--bg-sunken)]"
            >
              <Avatar name={u.name} src={u.avatarUrl} size={38} />
              <span>
                <span className="block text-[15px] font-semibold">{u.username}</span>
                <span className="block text-xs text-[var(--faint)]">{u.name}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </SheetShell>
  );
}

function Row({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left hover:bg-[var(--bg-sunken)]"
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--bg-sunken)] text-[var(--ink-2)]">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-xs text-[var(--faint)]">{hint}</span>
      </span>
    </button>
  );
}
