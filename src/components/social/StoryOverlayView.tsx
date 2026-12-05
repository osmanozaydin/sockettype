"use client";

import Link from "next/link";
import { AtSign, MapPin } from "lucide-react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import type { StoryOverlay } from "./types";

/** Arka planı açık renkse koyu yazı kullan. */
export function readableOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 160 ? "#111111" : "#FFFFFF";
}

/**
 * Hikaye katmanı. Kare `container-type: size` olduğundan boyutlar `cqw`
 * birimiyle verilir; mobildeki gibi kare genişliğine orantılı çizilir.
 */
export function StoryOverlayView({
  overlay,
  interactive,
  selected,
  onPointerDown,
  linkMentions,
}: {
  overlay: StoryOverlay;
  interactive?: boolean;
  selected?: boolean;
  onPointerDown?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  linkMentions?: boolean;
}) {
  const fs = overlay.size * 100; // cqw
  const style: CSSProperties = {
    left: `${overlay.x * 100}%`,
    top: `${overlay.y * 100}%`,
    transform: `translate(-50%, -50%) rotate(${overlay.rotation}deg)`,
    maxWidth: "90cqw",
    touchAction: "none",
  };

  let content: React.ReactNode;
  if (overlay.type === "text") {
    const solid = overlay.style === "solid";
    const soft = overlay.style === "soft";
    content = (
      <span
        className="block whitespace-pre-wrap break-words text-center font-bold leading-[1.22] tracking-[-0.01em]"
        style={{
          fontSize: `${fs}cqw`,
          color: solid ? readableOn(overlay.color) : overlay.color,
          background: solid ? overlay.color : soft ? "rgba(0,0,0,0.55)" : "transparent",
          padding: solid || soft ? `${fs * 0.22}cqw ${fs * 0.45}cqw` : 0,
          borderRadius: `${fs * 0.35}cqw`,
          textShadow: solid || soft ? "none" : "0 1px 4px rgba(0,0,0,0.45)",
        }}
      >
        {overlay.text}
      </span>
    );
  } else {
    const pf = fs * 0.82;
    const Icon = overlay.type === "location" ? MapPin : AtSign;
    const label =
      overlay.type === "location" ? overlay.label.toLocaleUpperCase("tr-TR") : overlay.username;
    const pill = (
      <span
        className="flex max-w-[85cqw] items-center bg-white font-extrabold text-[var(--pink)] shadow-[0_2px_8px_rgba(0,0,0,0.2)]"
        style={{
          fontSize: `${pf}cqw`,
          gap: `${pf * 0.3}cqw`,
          padding: `${pf * 0.38}cqw ${pf * 0.6}cqw`,
          borderRadius: `${pf * 0.45}cqw`,
          lineHeight: 1.2,
        }}
      >
        <Icon style={{ width: `${pf * 1.05}cqw`, height: `${pf * 1.05}cqw` }} strokeWidth={2.6} />
        <span className="truncate">{label}</span>
      </span>
    );
    content =
      overlay.type === "mention" && linkMentions ? (
        <Link href={`/sosyal/u/${overlay.username}`} onClick={(e) => e.stopPropagation()}>
          {pill}
        </Link>
      ) : (
        pill
      );
  }

  return (
    <div
      className={`absolute select-none ${interactive ? "cursor-grab active:cursor-grabbing" : ""} ${
        overlay.type === "mention" && linkMentions ? "z-20" : interactive ? "" : "pointer-events-none"
      }`}
      style={{
        ...style,
        outline: selected ? "1.5px dashed rgba(255,255,255,0.85)" : undefined,
        outlineOffset: 4,
        borderRadius: 6,
      }}
      onPointerDown={onPointerDown}
    >
      {content}
    </div>
  );
}
