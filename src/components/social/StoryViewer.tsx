"use client";

import { useCallback, useEffect, useState } from "react";
import { X } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import type { StoryGroup } from "./types";

const DURATION = 5000;

/** Tam ekran hikaye görüntüleyici: otomatik ilerler, sağ/sol dokunuşla gezinilir. */
export function StoryViewer({
  groups,
  startIndex,
  onClose,
}: {
  groups: StoryGroup[];
  startIndex: number;
  onClose: () => void;
}) {
  const [g, setG] = useState(startIndex);
  const [s, setS] = useState(0);
  const group = groups[g];
  const story = group?.stories[s];

  const next = useCallback(() => {
    if (!group) return;
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < groups.length - 1) {
      setG(g + 1);
      setS(0);
    } else onClose();
  }, [g, s, group, groups.length, onClose]);

  const prev = useCallback(() => {
    if (s > 0) setS(s - 1);
    else if (g > 0) {
      setG(g - 1);
      setS(groups[g - 1].stories.length - 1);
    }
  }, [g, s, groups]);

  useEffect(() => {
    const t = window.setTimeout(next, DURATION);
    return () => window.clearTimeout(t);
  }, [next]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  if (!group || !story) return null;

  return (
    <div className="fixed inset-0 z-[2500] flex items-center justify-center bg-black/95 sm:p-6">
      <div className="relative h-full w-full overflow-hidden bg-black sm:h-[82dvh] sm:max-w-sm sm:rounded-[20px]">
        <div
          className="absolute inset-x-3 z-20 flex gap-1"
          style={{ top: "max(12px, env(safe-area-inset-top))" }}
        >
          {group.stories.map((item, i) => (
            <div key={item.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              <div
                key={`${g}-${s}`}
                className="h-full rounded-full bg-white"
                style={
                  i < s
                    ? { width: "100%" }
                    : i === s
                      ? { width: "100%", animation: `story-progress ${DURATION}ms linear` }
                      : { width: 0 }
                }
              />
            </div>
          ))}
        </div>
        <div
          className="absolute inset-x-3 z-20 flex items-center gap-2.5"
          style={{ top: "calc(max(12px, env(safe-area-inset-top)) + 12px)" }}
        >
          <Avatar name={group.user.name} src={group.user.avatarUrl} size={30} />
          <span className="text-sm font-semibold text-white">{group.user.username}</span>
          {story.createdAt ? (
            <span className="text-xs text-white/60">{timeAgo(story.createdAt)}</span>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white"
            aria-label="Kapat"
          >
            <X size={16} />
          </button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={story.imageUrl} alt="" className="h-full w-full object-contain" />
        {story.text ? (
          <p className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 to-transparent px-5 pb-8 pt-16 text-[15px] text-white">
            {story.text}
          </p>
        ) : null}
        <button
          type="button"
          aria-label="Önceki"
          onClick={prev}
          className="absolute inset-y-0 left-0 z-10 w-1/3"
        />
        <button
          type="button"
          aria-label="Sonraki"
          onClick={next}
          className="absolute inset-y-0 right-0 z-10 w-2/3"
        />
      </div>
    </div>
  );
}
