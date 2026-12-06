"use client";

import { useState } from "react";

export type Restrictions = {
  banned: boolean;
  bannedUntil: string | null;
  postBanUntil: string | null;
  commentBanUntil: string | null;
  followBanUntil: string | null;
  dmBanUntil: string | null;
};

const KINDS = [
  ["post", "Paylaşım", "postBanUntil"],
  ["comment", "Yorum", "commentBanUntil"],
  ["follow", "Takip", "followBanUntil"],
  ["dm", "Mesaj", "dmBanUntil"],
] as const;

const DAY_OPTIONS = [1, 3, 7, 14, 30, 90];

function fmt(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" });
}

/** Kullanıcının aktif yaptırımlarını rozet olarak gösterir. */
export function RestrictionBadges({ r }: { r: Restrictions }) {
  const items: string[] = [];
  if (r.banned) items.push("Kalıcı ban");
  if (r.bannedUntil) items.push(`Askıda · ${fmt(r.bannedUntil)}`);
  for (const [, label, field] of KINDS) {
    const v = r[field];
    if (v) items.push(`${label} yasağı · ${fmt(v)}`);
  }
  if (!items.length) return <span className="text-xs text-[var(--muted)]">Kısıt yok</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((t) => (
        <span key={t} className="badge badge-danger">
          {t}
        </span>
      ))}
    </div>
  );
}

/**
 * Bir kullanıcıya doğrudan yaptırım uygulama paneli
 * (süreli/kalıcı ban, işlem yasakları, uyarı, içerik ve hesap silme).
 */
export function UserModeration({
  userId,
  isAdmin,
  restrictions,
  onDone,
}: {
  userId: string;
  isAdmin?: boolean;
  restrictions: Restrictions;
  onDone: (message: string) => void;
}) {
  const [days, setDays] = useState(7);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function act(body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, reason: reason || undefined, ...body }),
      });
      const data = await res.json().catch(() => ({}));
      onDone(res.ok ? "İşlem uygulandı" : (data.error ?? "İşlem başarısız"));
    } finally {
      setBusy(false);
    }
  }

  const btn = "btn btn-sm disabled:opacity-50";
  const anyRestriction =
    restrictions.bannedUntil || KINDS.some(([, , f]) => restrictions[f]);

  return (
    <div className="space-y-2">
      <RestrictionBadges r={restrictions} />
      {isAdmin ? (
        <p className="text-xs text-[var(--muted)]">Admin hesaplarına yaptırım uygulanamaz.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="field h-8 w-auto text-xs"
            >
              {DAY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d} gün
                </option>
              ))}
            </select>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Gerekçe (kullanıcıya gösterilir)"
              maxLength={300}
              className="field h-8 min-w-40 flex-1 text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} className={`${btn} btn-danger`}
              onClick={() => void act({ action: "ban", days })}>
              {days} gün askıya al
            </button>
            {KINDS.map(([kind, label]) => (
              <button key={kind} type="button" disabled={busy} className={`${btn} btn-ghost`}
                onClick={() => void act({ action: "restrict", kind, days })}>
                {label} yasağı
              </button>
            ))}
            <button type="button" disabled={busy} className={`${btn} btn-ghost`}
              onClick={() => void act({ action: "warn" })}>
              Uyar
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {restrictions.banned || restrictions.bannedUntil ? (
              <button type="button" disabled={busy} className={`${btn} btn-ghost !text-[var(--teal)]`}
                onClick={() => void act({ action: "unban" })}>
                Banı kaldır
              </button>
            ) : (
              <button type="button" disabled={busy} className={`${btn} btn-danger`}
                onClick={() => void act({ action: "ban", days: null }, "Hesap kalıcı olarak banlanacak. Emin misin?")}>
                Kalıcı ban
              </button>
            )}
            {anyRestriction ? (
              <button type="button" disabled={busy} className={`${btn} btn-ghost !text-[var(--teal)]`}
                onClick={() => void act({ action: "unrestrict" })}>
                Yasakları kaldır
              </button>
            ) : null}
            <button type="button" disabled={busy} className={`${btn} btn-ghost`}
              onClick={() => void act({ action: "delete_content" }, "Kullanıcının tüm gönderi, hikaye ve yorumları silinecek.")}>
              Tüm içeriğini sil
            </button>
            <button type="button" disabled={busy} className={`${btn} border-[var(--danger)] bg-[var(--danger)] text-white`}
              onClick={() => void act({ action: "delete_user" }, "Kullanıcı hesabı ve tüm verileri KALICI olarak silinecek. Geri alınamaz.")}>
              Kullanıcıyı sil
            </button>
          </div>
        </>
      )}
    </div>
  );
}
