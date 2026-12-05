"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Laptop, Loader2, Lock, MessageSquarePlus, Search, Trash2 } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { ensureDevice } from "@/lib/e2e";
import { timeAgo } from "@/lib/time";

type Conversation = {
  id: string;
  user: { id: string; name: string; username: string; avatarUrl: string | null };
  lastMessageAt: string;
  lastFromMe: boolean;
  hasMessages: boolean;
  unread: number;
};

type Device = { id: string; label: string; createdAt: string; publicKey: string };

export function MessagesHome() {
  const router = useRouter();
  const to = useSearchParams().get("to");
  const [list, setList] = useState<Conversation[] | null>(null);
  const [me, setMe] = useState<{ id: string } | null | undefined>(undefined);
  const [myDeviceId, setMyDeviceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(async (d) => {
        if (cancelled) return;
        setMe(d.user ?? null);
        if (!d.user) return;
        // Bu tarayıcıyı şifreli mesajlaşma cihazı olarak kaydet
        ensureDevice(d.user.id)
          .then((k) => !cancelled && setMyDeviceId(k.deviceId))
          .catch((e) => !cancelled && setError(e instanceof Error ? e.message : "Cihaz kaydedilemedi"));
        if (to) {
          const res = await fetch("/api/dm/conversations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: to }),
          });
          const c = await res.json().catch(() => ({}));
          if (res.ok) return router.replace(`/sosyal/mesajlar/${c.id}`);
          setError(c.error ?? "Sohbet açılamadı");
        }
        const l = await fetch("/api/dm/conversations").then((r) => r.json());
        if (!cancelled) setList(l.conversations ?? []);
      })
      .catch(() => !cancelled && setList([]));
    return () => {
      cancelled = true;
    };
  }, [to, router]);

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 md:pt-8">
        <Link href="/sosyal" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          ST Sosyal
        </Link>
        <div className="mt-5 flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[28px]">Mesajlar</h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted)]">
              <Lock size={12} /> Uçtan uca şifreli. Mesajlarını SocketType dahil kimse okuyamaz.
            </p>
          </div>
          {me ? (
            <div className="flex gap-1">
              <button type="button" onClick={() => setDevicesOpen(true)} className="btn btn-quiet btn-icon" aria-label="Cihazlarım" title="Cihazlarım">
                <Laptop size={18} />
              </button>
              <button type="button" onClick={() => setNewOpen(true)} className="btn btn-social btn-sm">
                <MessageSquarePlus size={15} /> Yeni
              </button>
            </div>
          ) : null}
        </div>

        {error ? <p className="notice notice-error mt-4">{error}</p> : null}

        <div className="panel mt-5 overflow-hidden">
          {me === null ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-[var(--muted)]">Mesajlaşmak için giriş yap.</p>
            </div>
          ) : list === null ? (
            <div className="space-y-2 p-4">
              <div className="skeleton h-14 rounded-[10px]" />
              <div className="skeleton h-14 rounded-[10px]" />
            </div>
          ) : list.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-[var(--muted)]">
              Henüz mesajın yok. Bir profildeki “Mesaj” düğmesiyle ya da “Yeni” ile sohbet başlat.
            </p>
          ) : (
            <ul>
              {list.map((c) => (
                <li key={c.id} className="border-b border-[var(--line)] last:border-b-0">
                  <Link href={`/sosyal/mesajlar/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-[var(--surface-hover)]">
                    <Avatar name={c.user.name} src={c.user.avatarUrl} size={46} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[15px] ${c.unread ? "font-bold" : "font-semibold"}`}>{c.user.name}</span>
                      <span className="block truncate text-xs text-[var(--muted)]">
                        {c.hasMessages
                          ? `${c.unread ? `${c.unread} yeni mesaj` : c.lastFromMe ? "Sen: şifreli mesaj" : "Şifreli mesaj"} · ${timeAgo(c.lastMessageAt)}`
                          : `@${c.user.username}`}
                      </span>
                    </span>
                    {c.unread ? <span className="h-2.5 w-2.5 rounded-full bg-[var(--pink)]" /> : null}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {newOpen ? <NewMessage onClose={() => setNewOpen(false)} /> : null}
      {devicesOpen ? <Devices currentId={myDeviceId} onClose={() => setDevicesOpen(false)} /> : null}
      <AuthModal open={me === null} onClose={() => router.push("/sosyal")} onSuccess={() => window.location.reload()} />
    </div>
  );
}

function NewMessage({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<Array<{ id: string; name: string; username: string; avatarUrl: string | null; isMe: boolean }>>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (!term) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/social/search?type=users&q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setUsers((d.users ?? []).filter((u: { isMe: boolean }) => !u.isMe)))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  async function start(userId: string) {
    setBusy(userId);
    setError(null);
    const res = await fetch("/api/dm/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const d = await res.json().catch(() => ({}));
    if (res.ok) router.push(`/sosyal/mesajlar/${d.id}`);
    else {
      setError(d.error ?? "Sohbet açılamadı");
      setBusy(null);
    }
  }

  return (
    <Sheet open onClose={onClose} eyebrow="Mesajlar" title="Yeni mesaj">
      <div className="search-wrap">
        <Search size={16} />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Kişi ara" className="field" />
      </div>
      {error ? <p className="notice notice-error mt-3">{error}</p> : null}
      <ul className="mt-3 space-y-1">
        {(q.trim() ? users : []).map((u) => (
          <li key={u.id}>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void start(u.id)}
              className="flex w-full items-center gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-[var(--surface-hover)]"
            >
              <Avatar name={u.name} src={u.avatarUrl} size={38} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{u.name}</span>
                <span className="block truncate text-xs text-[var(--muted)]">@{u.username}</span>
              </span>
              {busy === u.id ? <Loader2 size={15} className="animate-spin" /> : null}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

function Devices({ currentId, onClose }: { currentId: string | null; onClose: () => void }) {
  const [devices, setDevices] = useState<Device[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dm/devices")
      .then((r) => r.json())
      .then((d) => !cancelled && setDevices(d.devices ?? []))
      .catch(() => !cancelled && setDevices([]));
    return () => {
      cancelled = true;
    };
  }, []);

  async function revoke(id: string) {
    if (
      !window.confirm(
        "Bu cihaz şifreli mesajlardan çıkarılacak. O cihazdaki mesaj geçmişi okunamaz hale gelir ve yeni mesaj alamaz.",
      )
    )
      return;
    const res = await fetch(`/api/dm/devices/${id}`, { method: "DELETE" });
    if (res.ok) setDevices((prev) => (prev ?? []).filter((d) => d.id !== id));
  }

  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow="Güvenlik"
      title="Şifreli mesaj cihazların"
      description="Her cihazın kendi anahtarı vardır. Yeni bir cihaz, eklendiği andan önceki mesajları okuyamaz."
    >
      {devices === null ? (
        <div className="skeleton h-12 rounded-[10px]" />
      ) : (
        <ul className="space-y-1">
          {devices.map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-[10px] px-1 py-2">
              <Laptop size={18} className="shrink-0 text-[var(--muted)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {d.label} {d.id === currentId ? <span className="badge badge-pink ml-1">Bu cihaz</span> : null}
                </span>
                <span className="block text-xs text-[var(--muted)]">
                  Eklendi {new Date(d.createdAt).toLocaleDateString("tr-TR")} · {d.publicKey.slice(0, 8)}…
                </span>
              </span>
              {d.id !== currentId ? (
                <button type="button" onClick={() => void revoke(d.id)} className="btn btn-quiet btn-sm btn-icon text-[var(--bad)]" aria-label="Cihazı kaldır">
                  <Trash2 size={15} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
