"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  AtSign,
  Bell,
  Heart,
  MessageCircle,
  PhoneMissed,
  Route,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { PlatformHeader } from "@/components/PlatformHeader";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";

type Notification = {
  id: string;
  type: string;
  text: string | null;
  read: boolean;
  createdAt: string;
  actor: { id: string; name: string; username: string; avatarUrl: string | null } | null;
  post: { id: string; text: string; imageUrl: string | null } | null;
  commentId: string | null;
  followingBack: boolean;
  /** follow_request: istek hâlâ onay bekliyor mu */
  requestPending?: boolean;
  /** Geri takip gizli hesaba istek olarak gitti */
  backRequested?: boolean;
  /** Bu oturumda onaylanan/reddedilen istek */
  resolved?: "accepted" | "declined";
};

const ICON: Record<string, { icon: React.ReactNode; tone: string }> = {
  like: { icon: <Heart size={12} fill="currentColor" />, tone: "#e0457b" },
  comment: { icon: <MessageCircle size={12} />, tone: "#2f6fed" },
  follow: { icon: <UserPlus size={12} />, tone: "#7a5af8" },
  follow_request: { icon: <UserPlus size={12} />, tone: "#7a5af8" },
  follow_accept: { icon: <UserCheck size={12} />, tone: "#15803d" },
  mention: { icon: <AtSign size={12} />, tone: "#0ea5a4" },
  story_mention: { icon: <AtSign size={12} />, tone: "#f59e0b" },
  dm: { icon: <Send size={12} />, tone: "#14161a" },
  moderation: { icon: <ShieldAlert size={12} />, tone: "#c2410c" },
  report_resolved: { icon: <ShieldCheck size={12} />, tone: "#15803d" },
  missed_call: { icon: <PhoneMissed size={12} />, tone: "#dc2626" },
  route_save: { icon: <Route size={12} />, tone: "#12925c" },
};

function describe(n: Notification) {
  switch (n.type) {
    case "like":
      return "gönderini beğendi.";
    case "comment":
      return `yorum yaptı: ${n.text ?? ""}`;
    case "follow":
      return "seni takip etmeye başladı.";
    case "follow_request":
      return n.resolved === "accepted"
        ? "artık seni takip ediyor."
        : n.resolved === "declined"
          ? "takip isteğini reddettin."
          : n.requestPending
            ? "seni takip etmek istiyor."
            : "takip isteği gönderdi.";
    case "follow_accept":
      return "takip isteğini onayladı.";
    case "mention":
      return `senden bahsetti: ${n.text ?? ""}`;
    case "story_mention":
      return "hikayesinde senden bahsetti.";
    case "dm":
      return "sana yeni bir mesaj gönderdi.";
    case "missed_call":
      return "seni aradı (cevapsız sesli arama).";
    case "route_save":
      return `paylaştığın rotayı kaydetti${n.text ? `: ${n.text}` : "."}`;
    default:
      return n.text ?? "";
  }
}

function href(n: Notification) {
  if (n.type === "dm") return "/sosyal/mesajlar";
  if (n.type === "missed_call" && n.actor) return `/sosyal/mesajlar?to=${n.actor.id}`;
  if (n.post) return `/sosyal/p/${n.post.id}${n.type === "comment" || n.commentId ? "?yorumlar=1" : ""}`;
  if (n.actor) return `/sosyal/u/${n.actor.username}`;
  return null;
}

export default function NotificationsPage() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [more, setMore] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/notifications")
      .then(async (r) => {
        if (r.status === 401) {
          if (!cancelled) setSignedOut(true);
          return;
        }
        const d = await r.json();
        if (cancelled) return;
        setItems(d.notifications ?? []);
        setMore((d.notifications ?? []).length >= 40);
        // Sayfa açılınca hepsini okundu yap (görsel olarak bu oturumda vurgulu kalır)
        if (d.unread) void fetch("/api/notifications", { method: "POST", body: "{}", headers: { "Content-Type": "application/json" } });
      })
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadMore() {
    const last = items?.[items.length - 1];
    if (!last) return;
    const d = await fetch(`/api/notifications?before=${encodeURIComponent(last.createdAt)}`).then((r) => r.json());
    const next = (d.notifications ?? []) as Notification[];
    setItems((prev) => [...(prev ?? []), ...next]);
    setMore(next.length >= 40);
  }

  async function answerRequest(n: Notification, action: "accept" | "decline") {
    if (!n.actor) return;
    setBusy(n.id);
    const res = await fetch("/api/social/follow-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: n.actor.id, action }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setItems((prev) =>
        (prev ?? []).map((x) =>
          x.id === n.id ? { ...x, requestPending: false, resolved: action === "accept" ? "accepted" : "declined" } : x,
        ),
      );
    } else window.alert(d.error ?? "İşlem başarısız");
  }

  async function followBack(n: Notification) {
    if (!n.actor) return;
    setBusy(n.id);
    const res = await fetch("/api/social/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: n.actor.id }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (res.ok) {
      setItems((prev) =>
        (prev ?? []).map((x) => (x.actor?.id === n.actor?.id ? { ...x, followingBack: d.following, backRequested: Boolean(d.requested) } : x)),
      );
    } else window.alert(d.error ?? "İşlem başarısız");
  }

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 md:pt-8">
        <Link href="/sosyal" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          ST Sosyal
        </Link>
        <h1 className="font-display mt-5 flex items-center gap-2 text-[28px]">
          <Bell size={22} /> Bildirimler
        </h1>
        <div className="panel mt-5 overflow-hidden">
          {signedOut ? (
            <p className="px-6 py-12 text-center text-sm text-[var(--muted)]">Bildirimlerini görmek için giriş yap.</p>
          ) : items === null ? (
            <div className="space-y-2 p-4">
              <div className="skeleton h-14 rounded-[10px]" />
              <div className="skeleton h-14 rounded-[10px]" />
            </div>
          ) : items.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-[var(--muted)]">
              Henüz bildirim yok. Beğeniler, yorumlar, takipler ve mesajlar burada görünür.
            </p>
          ) : (
            <ul>
              {items.map((n) => {
                const meta = ICON[n.type] ?? ICON.moderation;
                const to = href(n);
                const body = (
                  <>
                    <span className="relative shrink-0">
                      {n.actor ? (
                        <Avatar name={n.actor.name} src={n.actor.avatarUrl} size={42} />
                      ) : (
                        <span className="grid h-[42px] w-[42px] place-items-center rounded-full bg-[var(--bg-sunken)]">
                          <ShieldCheck size={18} />
                        </span>
                      )}
                      <span
                        className="absolute -bottom-0.5 -right-0.5 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--surface)] text-white"
                        style={{ background: meta.tone }}
                      >
                        {meta.icon}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1 text-[14px] leading-snug">
                      {n.actor ? <b>{n.actor.username} </b> : <b>SocketType </b>}
                      <span className="line-clamp-2 inline text-[var(--ink-2)]">{describe(n)}</span>
                      <span className="mt-0.5 block text-xs text-[var(--faint)]">{timeAgo(n.createdAt)}</span>
                    </span>
                    {n.post?.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={n.post.imageUrl} alt="" className="h-11 w-11 shrink-0 rounded-[8px] object-cover" />
                    ) : null}
                  </>
                );
                return (
                  <li
                    key={n.id}
                    className={`flex items-center gap-3 border-b border-[var(--line)] px-4 py-3 last:border-b-0 ${
                      n.read ? "" : "bg-[var(--pink-soft)]"
                    }`}
                  >
                    {to ? (
                      <Link href={to} className="flex min-w-0 flex-1 items-center gap-3">
                        {body}
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
                    )}
                    {n.type === "follow_request" && n.actor && n.requestPending ? (
                      <span className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          disabled={busy === n.id}
                          onClick={() => void answerRequest(n, "accept")}
                          className="btn btn-sm btn-social"
                        >
                          Onayla
                        </button>
                        <button
                          type="button"
                          disabled={busy === n.id}
                          onClick={() => void answerRequest(n, "decline")}
                          className="btn btn-sm btn-ghost"
                        >
                          Reddet
                        </button>
                      </span>
                    ) : null}
                    {(n.type === "follow" || n.type === "follow_accept" || n.resolved === "accepted") && n.actor ? (
                      <button
                        type="button"
                        disabled={busy === n.id}
                        onClick={() => void followBack(n)}
                        className={`btn btn-sm shrink-0 ${n.followingBack || n.backRequested ? "btn-ghost" : "btn-social"}`}
                      >
                        {n.followingBack ? "Takiptesin" : n.backRequested ? "İstek gönderildi" : "Geri takip et"}
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {items && items.length > 0 && more ? (
          <button type="button" onClick={() => void loadMore()} className="btn btn-ghost mt-3 w-full">
            Daha eski bildirimler
          </button>
        ) : null}
      </main>
    </div>
  );
}
