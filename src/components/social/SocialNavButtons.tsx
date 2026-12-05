"use client";

import Link from "next/link";
import { Bell, Bookmark, Send } from "lucide-react";

/** ST Sosyal başlığındaki bildirim / mesaj / kaydedilenler kısayolları. */
export function SocialNavButtons({ unread = 0, signedIn }: { unread?: number; signedIn: boolean }) {
  if (!signedIn) return null;
  return (
    <div className="flex items-center gap-1">
      <Link href="/sosyal/kaydedilenler" className="btn btn-quiet btn-icon" aria-label="Kaydedilenler" title="Kaydedilenler">
        <Bookmark size={19} />
      </Link>
      <Link href="/sosyal/mesajlar" className="btn btn-quiet btn-icon" aria-label="Mesajlar" title="Mesajlar">
        <Send size={19} />
      </Link>
      <Link href="/sosyal/bildirimler" className="btn btn-quiet btn-icon relative" aria-label={`Bildirimler${unread ? ` (${unread} yeni)` : ""}`} title="Bildirimler">
        <Bell size={19} />
        {unread > 0 ? (
          <span className="absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[var(--pink)] px-1 text-[10px] font-bold leading-none text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </Link>
    </div>
  );
}
