"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Lock, ShieldOff, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { socialApi } from "@/lib/social-client";
import type { AuthUser } from "@/lib/types";

type FollowRequest = {
  id: string;
  createdAt: string;
  user: { id: string; name: string; username: string; avatarUrl: string | null };
};

/** Gizli hesap anahtarı + bekleyen takip istekleri. */
export function PrivateAccount({ user, onUpdated }: { user: AuthUser; onUpdated: (u: AuthUser) => void }) {
  const [isPrivate, setIsPrivate] = useState(Boolean(user.isPrivate));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requests, setRequests] = useState<FollowRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/social/follow-requests")
      .then((r) => r.json())
      .then((d) => !cancelled && setRequests(d.requests ?? []))
      .catch(() => !cancelled && setRequests([]));
    return () => {
      cancelled = true;
    };
  }, [isPrivate]);

  async function toggle(next: boolean) {
    if (
      !next &&
      (requests?.length ?? 0) > 0 &&
      !window.confirm(`Hesabını herkese açık yaparsan bekleyen ${requests!.length} takip isteği otomatik onaylanır. Devam edilsin mi?`)
    ) {
      return;
    }
    setSaving(true);
    setError(null);
    setIsPrivate(next);
    const res = await fetch("/api/auth/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrivate: next }),
    });
    const d = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setIsPrivate(!next);
      setError(d.error ?? "Kaydedilemedi");
      return;
    }
    onUpdated({ ...user, ...d.user });
  }

  async function answer(r: FollowRequest, action: "accept" | "decline") {
    setBusy(r.id);
    const res = await fetch("/api/social/follow-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: r.user.id, action }),
    });
    setBusy(null);
    if (res.ok) setRequests((prev) => (prev ?? []).filter((x) => x.id !== r.id));
  }

  return (
    <section className="panel-2 p-4">
      <label className="flex cursor-pointer items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Lock size={15} />
            Gizli hesap
          </span>
          <span className="mt-1 block text-xs text-[var(--muted)]">
            Açıkken gönderilerini, hikayelerini ve takip listelerini yalnızca onayladığın takipçiler görür. Yeni takip
            istekleri bildirim olarak gelir.
          </span>
        </span>
        <input
          type="checkbox"
          className="switch mt-0.5 shrink-0"
          checked={isPrivate}
          disabled={saving}
          onChange={(e) => void toggle(e.target.checked)}
          aria-label="Gizli hesap"
        />
      </label>
      {error ? <p className="mt-2 text-xs text-[var(--danger)]">{error}</p> : null}
      {requests && requests.length > 0 ? (
        <div className="mt-4 border-t border-[var(--line)] pt-3">
          <p className="eyebrow mb-2">Takip istekleri · {requests.length}</p>
          <ul className="space-y-1">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-1">
                <Avatar name={r.user.name} src={r.user.avatarUrl} size={34} />
                <Link href={`/sosyal/u/${r.user.username}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">@{r.user.username}</span>
                  <span className="block truncate text-xs text-[var(--muted)]">{r.user.name}</span>
                </Link>
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => void answer(r, "accept")}
                  className="btn btn-social btn-sm"
                >
                  Onayla
                </button>
                <button
                  type="button"
                  disabled={busy === r.id}
                  onClick={() => void answer(r, "decline")}
                  className="btn btn-ghost btn-sm"
                >
                  Reddet
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

type BlockedUser = { id: string; name: string; username: string; avatarUrl: string | null; blockedAt: string };

/** Engellenen hesaplar listesi. */
export function BlockedUsers() {
  const [users, setUsers] = useState<BlockedUser[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    socialApi
      .blocked()
      .then((d) => !cancelled && setUsers(d.users))
      .catch(() => !cancelled && setUsers([]));
    return () => {
      cancelled = true;
    };
  }, []);

  async function unblock(id: string) {
    setBusy(id);
    try {
      await socialApi.setBlocked(id, false);
      setUsers((prev) => (prev ?? []).filter((u) => u.id !== id));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="panel-2 p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <ShieldOff size={15} />
        Engellenen hesaplar
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Engellediğin kişiler seni göremez, takip edemez ve mesaj gönderemez. Engellendiklerine dair bildirim almazlar.
      </p>
      {users === null ? (
        <div className="skeleton mt-3 h-10 rounded-[10px]" />
      ) : users.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Kimseyi engellemedin.</p>
      ) : (
        <ul className="mt-3 space-y-1">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-1">
              <Avatar name={u.name} src={u.avatarUrl} size={34} />
              <Link href={`/sosyal/u/${u.username}`} className="min-w-0 flex-1 truncate text-sm font-semibold">
                @{u.username}
              </Link>
              <button
                type="button"
                disabled={busy === u.id}
                onClick={() => void unblock(u.id)}
                className="btn btn-ghost btn-sm"
              >
                Engeli kaldır
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Hesabı kalıcı olarak silme (şifre onayı). */
export function DeleteAccount({ onDeleted }: { onDeleted?: () => void }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Hesap silinemedi");
      // Cihazdaki DM anahtarını da temizle
      try {
        localStorage.removeItem("st-dm-keys");
      } catch {
        /* yok say */
      }
      onDeleted?.();
      router.replace("/");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Hesap silinemedi");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-[color-mix(in_srgb,var(--bad)_35%,transparent)] p-4">
      <p className="flex items-center gap-2 text-sm font-semibold text-[var(--bad)]">
        <AlertTriangle size={15} />
        Hesabı sil
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">
        Hesabın; gönderilerin, yorumların, hikayelerin, mesajların, araçların, rotaların ve favorilerinle birlikte
        kalıcı olarak silinir. Bu işlem geri alınamaz.
      </p>
      {open ? (
        <div className="mt-3 space-y-2.5">
          <label className="block">
            <span className="field-label">Şifren</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
              autoComplete="current-password"
            />
          </label>
          <label className="block">
            <span className="field-label">Onaylamak için SİL yaz</span>
            <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className="field" autoCapitalize="characters" />
          </label>
          {error ? <p className="notice notice-error">{error}</p> : null}
          <div className="flex gap-2">
            <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost flex-1">
              Vazgeç
            </button>
            <button
              type="button"
              disabled={busy || !password || confirm.trim().toLocaleUpperCase("tr-TR") !== "SİL"}
              onClick={() => void remove()}
              className="btn flex-1 bg-[var(--bad)] text-white disabled:opacity-50"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              Kalıcı olarak sil
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="btn btn-ghost btn-sm mt-3 text-[var(--bad)]">
          <Trash2 size={14} />
          Hesabımı silmek istiyorum
        </button>
      )}
    </section>
  );
}
