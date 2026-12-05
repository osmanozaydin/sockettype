"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Pause, Play, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import { StoryOverlayView } from "./StoryOverlayView";
import type { StoryGroup } from "./types";

const IMAGE_DURATION = 5000;

/**
 * Tam ekran hikaye görüntüleyici: 9:16 kare, görsel/video, katmanlar.
 * Sağ/sol dokunuş ve ok tuşlarıyla gezinilir; basılı tutmak duraklatır.
 */
export function StoryViewer({
  groups,
  startIndex,
  onClose,
  meId,
  onChanged,
}: {
  groups: StoryGroup[];
  startIndex: number;
  onClose: () => void;
  meId?: string | null;
  onChanged?: () => void;
}) {
  const [g, setG] = useState(startIndex);
  const [s, setS] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const press = useRef({ timer: 0, held: false });
  const group = groups[g];
  const story = group?.stories[s];
  const isVideo = story?.mediaType === "video";

  const next = useCallback(() => {
    if (!group) return;
    setElapsed(0);
    setDuration(null);
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setS(0);
    } else onClose();
  }, [g, s, group, groups.length, onClose]);

  const prev = useCallback(() => {
    setElapsed(0);
    setDuration(null);
    if (s > 0) setS(s - 1);
    else if (g > 0) {
      setG(g - 1);
      setS(groups[g - 1].stories.length - 1);
    }
  }, [g, s, groups]);

  // Görseller için zamanlayıcı (video süresini kendi olaylarından alır)
  useEffect(() => {
    if (isVideo || paused || duration === null) return;
    const started = performance.now() - elapsed;
    let raf = 0;
    const tick = () => {
      const e = performance.now() - started;
      if (e >= duration) {
        next();
        return;
      }
      setElapsed(e);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // elapsed bilinçli olarak bağımlılık değil: duraklatınca kaldığı yerden devam eder
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVideo, paused, duration, next]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (paused) v.pause();
    else void v.play().catch(() => undefined);
  }, [paused, story?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
      if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  if (!group || !story) return null;

  const progress = duration ? Math.min(1, elapsed / duration) : 0;
  const mediaUrl = story.mediaUrl ?? story.imageUrl;
  const mine = meId && meId === group.user.id;

  async function remove() {
    if (!story || !window.confirm("Hikaye silinsin mi?")) return;
    const res = await fetch(`/api/social/stories/${story.id}`, { method: "DELETE" });
    if (res.ok) {
      onChanged?.();
      onClose();
    }
  }

  // Basılı tutunca duraklat, kısa dokunuşta gezin
  const pressStart = () => {
    press.current.held = false;
    press.current.timer = window.setTimeout(() => {
      press.current.held = true;
      setPaused(true);
    }, 220);
  };
  const pressEnd = (dir: "prev" | "next") => {
    window.clearTimeout(press.current.timer);
    if (press.current.held) setPaused(false);
    else if (dir === "prev") prev();
    else next();
  };
  const pressCancel = () => window.clearTimeout(press.current.timer);

  return (
    <div className="fixed inset-0 z-[2500] flex items-center justify-center bg-black/95">
      <div
        className="relative aspect-[9/16] w-[min(100vw,calc(100dvh*9/16))] overflow-hidden bg-[#111] sm:w-[min(100vw,calc(92dvh*9/16))] sm:rounded-[18px]"
        style={{ containerType: "size" }}
      >
        {isVideo ? (
          <video
            key={story.id}
            ref={videoRef}
            src={mediaUrl}
            className="absolute inset-0 h-full w-full object-cover"
            autoPlay
            playsInline
            muted={muted}
            onLoadedMetadata={(e) => setDuration((e.currentTarget.duration || 15) * 1000)}
            onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime * 1000)}
            onEnded={next}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={story.id}
            src={mediaUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            onLoad={() => setDuration(IMAGE_DURATION)}
            onError={() => setDuration(IMAGE_DURATION)}
          />
        )}

        {/* Dokunma alanları */}
        <button
          type="button"
          aria-label="Önceki"
          className="absolute inset-y-0 left-0 z-10 w-1/3"
          onPointerDown={pressStart}
          onPointerUp={() => pressEnd("prev")}
          onPointerLeave={pressCancel}
        />
        <button
          type="button"
          aria-label="Sonraki"
          className="absolute inset-y-0 right-0 z-10 w-2/3"
          onPointerDown={pressStart}
          onPointerUp={() => pressEnd("next")}
          onPointerLeave={pressCancel}
        />

        {(story.overlays ?? []).map((o) => (
          <StoryOverlayView key={o.id} overlay={o} linkMentions />
        ))}

        {story.text ? (
          <p className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/75 to-transparent px-5 pb-7 pt-16 text-[15px] text-white">
            {story.text}
          </p>
        ) : null}

        <div className="absolute inset-x-2.5 top-2.5 z-30 flex gap-1">
          {group.stories.map((item, i) => (
            <div key={item.id} className="h-[2.5px] flex-1 overflow-hidden rounded-full bg-white/30">
              <div
                className="h-full rounded-full bg-white"
                style={{ width: i < s ? "100%" : i === s ? `${progress * 100}%` : 0 }}
              />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-2.5 top-6 z-30 flex items-center gap-2">
          <Link
            href={`/sosyal/u/${group.user.username}`}
            className="flex items-center gap-2"
            onClick={onClose}
          >
            <Avatar name={group.user.name} src={group.user.avatarUrl} size={30} />
            <span className="text-sm font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.35)]">
              {group.user.username}
            </span>
          </Link>
          {story.createdAt ? (
            <span className="text-xs text-white/75">{timeAgo(story.createdAt)}</span>
          ) : null}
          <div className="ml-auto flex gap-1.5">
            {isVideo ? (
              <IconBtn label={muted ? "Sesi aç" : "Sesi kapat"} onClick={() => setMuted((m) => !m)}>
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </IconBtn>
            ) : null}
            <IconBtn label={paused ? "Oynat" : "Duraklat"} onClick={() => setPaused((p) => !p)}>
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </IconBtn>
            {mine ? (
              <IconBtn label="Hikayeyi sil" onClick={() => void remove()}>
                <Trash2 size={15} />
              </IconBtn>
            ) : null}
            <IconBtn label="Kapat" onClick={onClose}>
              <X size={16} />
            </IconBtn>
          </div>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-8 w-8 place-items-center rounded-full bg-black/30 text-white transition hover:bg-black/50"
    >
      {children}
    </button>
  );
}
