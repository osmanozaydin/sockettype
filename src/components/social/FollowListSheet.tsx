"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented, Sheet } from "@/components/ui/Sheet";

type Person = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  following: boolean;
  requested?: boolean;
  isMe: boolean;
};

export type FollowListType = "followers" | "following";

export function FollowListSheet({
  username,
  type,
  onClose,
  onTypeChange,
  viewerId,
  onRequireAuth,
  onFollowChange,
}: {
  username: string;
  type: FollowListType | null;
  onClose: () => void;
  onTypeChange: (t: FollowListType) => void;
  viewerId: string | null;
  onRequireAuth: () => void;
  onFollowChange?: () => void;
}) {
  const [data, setData] = useState<{ key: string; users: Person[] } | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const key = `${username}:${type}`;

  useEffect(() => {
    if (!type) return;
    let cancelled = false;
    fetch(`/api/social/profile/${encodeURIComponent(username)}/follows?type=${type}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setData({ key: `${username}:${type}`, users: d.users ?? [] });
      })
      .catch(() => {
        if (!cancelled) setData({ key: `${username}:${type}`, users: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [username, type]);

  async function toggle(p: Person) {
    if (!viewerId) return onRequireAuth();
    setBusy(p.id);
    const res = await fetch("/api/social/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: p.id }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      window.alert(d.error ?? "İşlem başarısız");
      return;
    }
    setData((cur) =>
      cur ? { ...cur, users: cur.users.map((u) => (u.id === p.id ? { ...u, following: d.following, requested: Boolean(d.requested) } : u)) } : cur,
    );
    onFollowChange?.();
  }

  const list = data?.key === key ? data.users : null;
  const term = q.trim().toLocaleLowerCase("tr-TR");
  const shown = (list ?? []).filter(
    (u) => !term || u.username.includes(term) || u.name.toLocaleLowerCase("tr-TR").includes(term),
  );

  return (
    <Sheet
      open={Boolean(type)}
      onClose={onClose}
      eyebrow={`@${username}`}
      title={type === "following" ? "Takip edilenler" : "Takipçiler"}
      toolbar={
        <div className="space-y-2">
          <Segmented
            value={type ?? "followers"}
            onChange={onTypeChange}
            items={[
              { id: "followers", label: "Takipçiler" },
              { id: "following", label: "Takip" },
            ]}
          />
          <div className="search-wrap">
            <Search size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Listede ara" className="field" />
          </div>
        </div>
      }
    >
      {list === null ? (
        <div className="space-y-2">
          <div className="skeleton h-12 rounded-[10px]" />
          <div className="skeleton h-12 rounded-[10px]" />
        </div>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--muted)]">
          {term ? "Eşleşen kişi yok." : type === "following" ? "Henüz kimseyi takip etmiyor." : "Henüz takipçi yok."}
        </p>
      ) : (
        <ul className="space-y-1">
          {shown.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-[10px] px-1 py-1.5">
              <Link href={`/sosyal/u/${p.username}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-3">
                <Avatar name={p.name} src={p.avatarUrl} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{p.username}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">{p.bio || p.name}</span>
                </span>
              </Link>
              {!p.isMe ? (
                <button
                  type="button"
                  disabled={busy === p.id}
                  onClick={() => void toggle(p)}
                  className={`btn btn-sm ${p.following || p.requested ? "btn-ghost" : "btn-social"}`}
                >
                  {p.following ? "Takiptesin" : p.requested ? "İstek gönderildi" : "Takip et"}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
