"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  Ban,
  BatteryCharging,
  CheckCircle2,
  Clock,
  Flag,
  ImagePlus,
  Loader2,
  MessageSquare,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { ReportDialog, type ReportRequest } from "@/components/social/ReportDialog";
import { uploadFile, type PostItem } from "@/components/social/types";
import { timeAgo } from "@/lib/time";
import type { AuthUser } from "@/lib/types";

type Status = "working" | "broken" | "busy" | "charged";
type PubUser = { id: string; name: string; username: string; avatarUrl: string | null };

type Community = {
  status: { status: Status; at: string; note: string | null } | null;
  last24h: Partial<Record<Status, number>>;
  rating: { avg: number; count: number } | null;
  reports: Array<{ id: string; status: Status; note: string | null; createdAt: string; user: PubUser }>;
  comments: Array<{
    id: string;
    text: string;
    imageUrl: string | null;
    rating: number | null;
    createdAt: string;
    user: PubUser;
    mine: boolean;
  }>;
  posts: PostItem[];
};

export const STATION_STATUS: Record<Status, { label: string; tone: string; icon: React.ReactNode }> = {
  working: { label: "Çalışıyor", tone: "#15803d", icon: <CheckCircle2 size={15} /> },
  charged: { label: "Şarj ettim", tone: "#2f6fed", icon: <BatteryCharging size={15} /> },
  busy: { label: "Sıra var", tone: "#d97706", icon: <Clock size={15} /> },
  broken: { label: "Arızalı", tone: "#dc2626", icon: <Ban size={15} /> },
};

/** İstasyon detayındaki topluluk bölümü: durum bildirimi, puan/yorum, etiketli gönderiler. */
export function StationCommunity({
  stationId,
  stationName,
  user,
  onRequireAuth,
}: {
  stationId: number;
  stationName: string;
  user: AuthUser | null;
  onRequireAuth: () => void;
}) {
  const [data, setData] = useState<Community | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [rating, setRating] = useState(0);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [report, setReport] = useState<ReportRequest | null>(null);

  const load = useCallback(async () => {
    const r = await fetch(`/api/stations/${stationId}/community`);
    const d = await r.json().catch(() => null);
    if (r.ok && d) setData(d);
    else setError(d?.error ?? "Topluluk bilgisi yüklenemedi");
  }, [stationId]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/stations/${stationId}/community`)
      .then((r) => r.json())
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError("Topluluk bilgisi yüklenemedi"));
    return () => {
      cancelled = true;
    };
  }, [stationId]);

  async function sendStatus(status: Status) {
    if (!user) return onRequireAuth();
    setBusy(`status:${status}`);
    setNotice(null);
    try {
      const res = await fetch(`/api/stations/${stationId}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Bildirilemedi");
      setNotice("Teşekkürler! Durum bildirimin diğer sürücülere görünüyor.");
      await load();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Bildirilemedi");
    } finally {
      setBusy(null);
    }
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault();
    if (!user) return onRequireAuth();
    if (!text.trim()) return;
    setBusy("comment");
    setNotice(null);
    try {
      const res = await fetch(`/api/stations/${stationId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, rating: rating || undefined, imageUrl: imageUrl || undefined }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Gönderilemedi");
      setText("");
      setRating(0);
      setImageUrl(null);
      await load();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gönderilemedi");
    } finally {
      setBusy(null);
    }
  }

  async function removeComment(id: string) {
    if (!window.confirm("Yorum silinsin mi?")) return;
    const res = await fetch(`/api/stations/comments/${id}`, { method: "DELETE" });
    if (res.ok) await load();
  }

  const counts = data?.last24h ?? {};
  const latest = data?.status;

  return (
    <section className="space-y-4 border-t border-[var(--line)] pt-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="eyebrow flex items-center gap-1.5">
          <Users size={13} /> Topluluk
        </h3>
        {data?.rating ? (
          <span className="flex items-center gap-1 text-sm font-semibold">
            <Star size={14} className="fill-[#f5b301] text-[#f5b301]" />
            {data.rating.avg.toFixed(1)}
            <span className="text-xs font-normal text-[var(--muted)]">({data.rating.count})</span>
          </span>
        ) : null}
      </div>

      {error ? <p className="text-sm text-[var(--muted)]">{error}</p> : null}

      {latest ? (
        <div
          className="flex items-start gap-2.5 rounded-[12px] border px-3 py-2.5"
          style={{ borderColor: `${STATION_STATUS[latest.status].tone}55`, background: `${STATION_STATUS[latest.status].tone}10` }}
        >
          <span style={{ color: STATION_STATUS[latest.status].tone }}>{STATION_STATUS[latest.status].icon}</span>
          <div className="min-w-0 text-sm">
            <p className="font-semibold">
              Son bildirim: {STATION_STATUS[latest.status].label}{" "}
              <span className="font-normal text-[var(--muted)]">· {timeAgo(latest.at)}</span>
            </p>
            {latest.note ? <p className="text-[var(--ink-2)]">{latest.note}</p> : null}
            {Object.keys(counts).length ? (
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                Son 24 saat:{" "}
                {(Object.keys(STATION_STATUS) as Status[])
                  .filter((s) => counts[s])
                  .map((s) => `${STATION_STATUS[s].label} ${counts[s]}`)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
        </div>
      ) : data ? (
        <p className="text-sm text-[var(--muted)]">Henüz durum bildirimi yok. İlk bildiren sen ol.</p>
      ) : (
        <div className="skeleton h-14 rounded-[12px]" />
      )}

      <div>
        <p className="mb-2 text-xs font-semibold text-[var(--muted)]">Şu an istasyondasın? Durumu bildir:</p>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(STATION_STATUS) as Status[]).map((s) => (
            <button
              key={s}
              type="button"
              disabled={busy !== null}
              onClick={() => void sendStatus(s)}
              className="btn btn-ghost btn-sm justify-start gap-2"
            >
              <span style={{ color: STATION_STATUS[s].tone }}>
                {busy === `status:${s}` ? <Loader2 size={15} className="animate-spin" /> : STATION_STATUS[s].icon}
              </span>
              {STATION_STATUS[s].label}
            </button>
          ))}
        </div>
      </div>

      {notice ? <p className="notice text-sm">{notice}</p> : null}

      <form onSubmit={sendComment} className="panel-2 space-y-2 p-3">
        <div className="flex items-center gap-1" aria-label="Puan">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => (user ? setRating(n === rating ? 0 : n) : onRequireAuth())}
              aria-label={`${n} yıldız`}
              className="p-0.5"
            >
              <Star size={18} className={n <= rating ? "fill-[#f5b301] text-[#f5b301]" : "text-[var(--line-3)]"} />
            </button>
          ))}
          <span className="ml-1 text-xs text-[var(--muted)]">{rating ? `${rating}/5` : "Puan ver (isteğe bağlı)"}</span>
        </div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => !user && onRequireAuth()}
          maxLength={600}
          rows={2}
          placeholder="Deneyimini paylaş: hız, kuyruk, ortam, ödeme…"
          className="field w-full resize-none py-2"
        />
        {imageUrl ? (
          <div className="relative w-fit">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageUrl} alt="" className="h-20 rounded-[8px] object-cover" />
            <button
              type="button"
              onClick={() => setImageUrl(null)}
              className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"
              aria-label="Fotoğrafı kaldır"
            >
              <X size={12} />
            </button>
          </div>
        ) : null}
        <div className="flex items-center gap-2">
          <label className="btn btn-quiet btn-sm btn-icon cursor-pointer" aria-label="Fotoğraf ekle" title="Fotoğraf ekle">
            {busy === "image" ? <Loader2 size={16} className="animate-spin" /> : <ImagePlus size={16} />}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (!user) return onRequireAuth();
                setBusy("image");
                void uploadFile(f, "social")
                  .then(setImageUrl)
                  .catch((err) => setNotice(err instanceof Error ? err.message : "Yüklenemedi"))
                  .finally(() => setBusy(null));
              }}
            />
          </label>
          <button type="submit" disabled={!text.trim() || busy !== null} className="btn btn-primary btn-sm ml-auto">
            {busy === "comment" ? <Loader2 size={14} className="animate-spin" /> : <MessageSquare size={14} />}
            Yorum yap
          </button>
        </div>
      </form>

      {data?.comments.length ? (
        <ul className="space-y-3">
          {data.comments.map((c) => (
            <li key={c.id} className="flex gap-2.5">
              <Link href={`/sosyal/u/${c.user.username}`} className="shrink-0">
                <Avatar name={c.user.name} src={c.user.avatarUrl} size={30} />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="text-[13px]">
                  <Link href={`/sosyal/u/${c.user.username}`} className="font-semibold hover:underline">
                    {c.user.username}
                  </Link>{" "}
                  <span className="text-[var(--faint)]">· {timeAgo(c.createdAt)}</span>
                  {c.rating ? (
                    <span className="ml-1.5 inline-flex items-center gap-0.5 text-xs font-semibold">
                      <Star size={11} className="fill-[#f5b301] text-[#f5b301]" />
                      {c.rating}
                    </span>
                  ) : null}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed">{c.text}</p>
                {c.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imageUrl} alt="" loading="lazy" className="mt-1.5 max-h-48 rounded-[10px] object-cover" />
                ) : null}
              </div>
              {c.mine ? (
                <button
                  type="button"
                  onClick={() => void removeComment(c.id)}
                  className="btn btn-quiet btn-sm btn-icon shrink-0 text-[var(--faint)]"
                  aria-label="Yorumu sil"
                >
                  <Trash2 size={13} />
                </button>
              ) : user ? (
                <button
                  type="button"
                  onClick={() =>
                    setReport({
                      targetType: "station_comment",
                      targetId: c.id,
                      user: { id: c.user.id, username: c.user.username },
                    })
                  }
                  className="btn btn-quiet btn-sm btn-icon shrink-0 text-[var(--faint)]"
                  aria-label="Yorumu şikayet et"
                >
                  <Flag size={13} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {data?.posts.length ? (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold text-[var(--muted)]">ST Sosyal’de bu istasyon</p>
            <Link
              href={`/sosyal?station=${stationId}&label=${encodeURIComponent(stationName)}`}
              className="text-xs font-semibold text-[var(--accent)]"
            >
              Tümü
            </Link>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {data.posts.map((p) => (
              <Link
                key={p.id}
                href={`/sosyal/p/${p.id}`}
                className="w-[180px] shrink-0 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)]"
              >
                {p.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.imageUrl} alt="" className="h-24 w-full object-cover" />
                ) : null}
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold">@{p.user.username}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-[var(--ink-2)]">{p.text || "Görsel paylaşım"}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <ReportDialog request={report} onClose={() => setReport(null)} onBlocked={() => void load()} />
    </section>
  );
}
