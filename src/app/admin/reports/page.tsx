"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";
import { type Restrictions, UserModeration } from "@/components/admin/UserModeration";

type Status = "open" | "resolved" | "dismissed" | "all";

type Group = {
  key: string;
  targetType: string;
  targetId: string;
  contentExists: boolean;
  snapshot: { text?: string | null; imageUrl?: string | null; [k: string]: unknown } | null;
  status: string;
  resolution: string | null;
  lastAt: string;
  reasons: string[];
  reports: {
    id: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    reporter: { id: string; name: string; username: string };
  }[];
  targetUser: {
    id: string;
    name: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: string;
    banReason: string | null;
    reportCount: number;
    postCount: number;
    restrictions: Restrictions;
  } | null;
};

const TYPE_LABEL: Record<string, string> = {
  post: "Gönderi",
  comment: "Yorum",
  story: "Hikaye",
  user: "Profil",
  station_comment: "İstasyon yorumu",
  message: "Mesaj",
};

const REASON_LABEL: Record<string, string> = {
  spam: "Spam",
  harassment: "Taciz / zorbalık",
  hate: "Nefret söylemi",
  sexual: "Cinsel içerik",
  violence: "Şiddet",
  misinformation: "Yanlış bilgi",
  impersonation: "Taklit hesap",
  other: "Diğer",
};

export default function AdminReportsPage() {
  const [status, setStatus] = useState<Status>("open");
  const [groups, setGroups] = useState<Group[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    try {
      const data = await fetch(`/api/admin/reports?status=${status}`).then((r) => r.json());
      setGroups(data.groups ?? []);
      setCounts(data.counts ?? {});
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/admin/reports?status=${status}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setGroups(data.groups ?? []);
        setCounts(data.counts ?? {});
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [status]);

  async function resolve(g: Group, body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusyKey(g.key);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportIds: g.reports.map((r) => r.id),
          note: notes[g.key] || undefined,
          ...body,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setMessage(res.ok ? `Tamam: ${data.resolution ?? "güncellendi"}` : (data.error ?? "İşlem başarısız"));
      if (res.ok) await load();
    } finally {
      setBusyKey(null);
    }
  }

  const btn = "rounded-lg border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50";

  return (
    <AdminGate>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Şikayetler</h2>
          <p className="mt-1 text-sm text-[#5B6B7C]">
            Kullanıcıların bildirdiği içerikler. Aynı içerik için gelen şikayetler birlikte gösterilir.
          </p>
        </div>
        <div className="flex gap-1.5">
          {(
            [
              ["open", "Açık"],
              ["resolved", "Çözüldü"],
              ["dismissed", "Reddedildi"],
              ["all", "Tümü"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                if (id === status) return;
                setLoading(true);
                setStatus(id);
              }}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                status === id ? "bg-[#1A2332] text-white" : "border border-[#D5DEE8] bg-white"
              }`}
            >
              {label}
              {id !== "all" && counts[id] ? ` (${counts[id]})` : ""}
            </button>
          ))}
        </div>
      </div>
      {message ? <p className="mt-3 text-sm text-[#0654C7]">{message}</p> : null}

      <div className="mt-4 space-y-4">
        {loading ? <p className="text-sm text-[#5B6B7C]">Yükleniyor…</p> : null}
        {!loading && !groups.length ? (
          <p className="rounded-2xl border border-dashed border-[#D5DEE8] bg-white p-6 text-center text-sm text-[#5B6B7C]">
            Bu durumda şikayet yok.
          </p>
        ) : null}
        {groups.map((g) => {
          const busy = busyKey === g.key;
          const d = days[g.key] ?? 7;
          const snapText =
            [g.snapshot?.text, g.snapshot?.decryptedByReporter, g.snapshot?.bio].find(
              (v): v is string => typeof v === "string" && v.length > 0,
            ) ?? null;
          const snapImg = typeof g.snapshot?.imageUrl === "string" ? g.snapshot.imageUrl : null;
          return (
            <article key={g.key} className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
              <header className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-[#1A2332] px-2 py-0.5 font-semibold text-white">
                  {TYPE_LABEL[g.targetType] ?? g.targetType}
                </span>
                <span className="rounded-full bg-[#FFF1EB] px-2 py-0.5 font-semibold text-[#C2410C]">
                  {g.reports.length} şikayet
                </span>
                {g.reasons.map((r) => (
                  <span key={r} className="rounded-full border border-[#D5DEE8] px-2 py-0.5 text-[#5B6B7C]">
                    {REASON_LABEL[r] ?? r}
                  </span>
                ))}
                {!g.contentExists ? (
                  <span className="rounded-full bg-[#F3F6FB] px-2 py-0.5 text-[#5B6B7C]">İçerik artık yok</span>
                ) : null}
                <span className="ml-auto text-[#5B6B7C]">{new Date(g.lastAt).toLocaleString("tr-TR")}</span>
              </header>

              <div className="mt-3 grid gap-4 md:grid-cols-[1fr_minmax(260px,360px)]">
                <div className="min-w-0 space-y-3">
                  <div className="rounded-xl bg-[#F3F6FB] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5B6B7C]">
                      Şikayet anındaki içerik
                    </p>
                    {snapImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={snapImg} alt="" className="mt-2 max-h-56 rounded-lg object-contain" />
                    ) : null}
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {snapText || (g.targetType === "user" ? "Profil şikayeti" : "Metin yok")}
                    </p>
                    {g.targetType === "post" && g.contentExists ? (
                      <Link href={`/sosyal/p/${g.targetId}`} target="_blank" className="mt-2 inline-block text-xs font-semibold text-[#0654C7]">
                        Gönderiyi aç ↗
                      </Link>
                    ) : null}
                    {g.targetType === "message" ? (
                      <p className="mt-2 text-[11px] text-[#5B6B7C]">
                        Mesajlar uçtan uca şifrelidir; metin şikayet edenin cihazından iletilmiştir.
                      </p>
                    ) : null}
                  </div>

                  <ul className="space-y-1.5">
                    {g.reports.map((r) => (
                      <li key={r.id} className="text-xs">
                        <span className="font-semibold">@{r.reporter.username}</span>{" "}
                        <span className="text-[#5B6B7C]">
                          · {REASON_LABEL[r.reason] ?? r.reason} · {new Date(r.createdAt).toLocaleString("tr-TR")}
                        </span>
                        {r.details ? <p className="mt-0.5 text-[#1A2332]">“{r.details}”</p> : null}
                      </li>
                    ))}
                  </ul>

                  {g.status !== "open" ? (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[#15803D]">{g.resolution ?? g.status}</span>
                      <button type="button" disabled={busy} className={`${btn} border-[#D5DEE8]`}
                        onClick={() => void resolve(g, { action: "reopen" })}>
                        Yeniden aç
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-[#D5DEE8] p-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          value={notes[g.key] ?? ""}
                          onChange={(e) => setNotes((n) => ({ ...n, [g.key]: e.target.value }))}
                          placeholder="Not / gerekçe (isteğe bağlı)"
                          maxLength={300}
                          className="min-w-40 flex-1 rounded-lg border border-[#D5DEE8] px-2 py-1.5 text-xs"
                        />
                        <select
                          value={d}
                          onChange={(e) => setDays((x) => ({ ...x, [g.key]: Number(e.target.value) }))}
                          className="rounded-lg border border-[#D5DEE8] bg-white px-2 py-1.5 text-xs"
                        >
                          {[1, 3, 7, 14, 30, 90].map((n) => (
                            <option key={n} value={n}>{n} gün</option>
                          ))}
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" disabled={busy} className={`${btn} border-[#D5DEE8]`}
                          onClick={() => void resolve(g, { action: "dismiss" })}>
                          İhlal yok (reddet)
                        </button>
                        {g.targetType !== "user" && g.contentExists ? (
                          <button type="button" disabled={busy} className={`${btn} border-[#FECACA] text-[#C2410C]`}
                            onClick={() => void resolve(g, { action: "delete_content" })}>
                            İçeriği sil
                          </button>
                        ) : null}
                        {g.targetUser && g.targetUser.role !== "ADMIN" ? (
                          <>
                            <button type="button" disabled={busy} className={`${btn} border-[#D5DEE8]`}
                              onClick={() => void resolve(g, { action: "warn", alsoDeleteContent: g.contentExists && g.targetType !== "user" })}>
                              {g.contentExists && g.targetType !== "user" ? "Sil + uyar" : "Uyar"}
                            </button>
                            {(["post", "comment", "follow", "dm"] as const).map((kind) => (
                              <button key={kind} type="button" disabled={busy} className={`${btn} border-[#D5DEE8]`}
                                onClick={() => void resolve(g, { action: "restrict", kind, days: d, alsoDeleteContent: g.contentExists && g.targetType !== "user" })}>
                                {{ post: "Paylaşım", comment: "Yorum", follow: "Takip", dm: "Mesaj" }[kind]} yasağı ({d}g)
                              </button>
                            ))}
                            <button type="button" disabled={busy} className={`${btn} border-[#FECACA] text-[#C2410C]`}
                              onClick={() => void resolve(g, { action: "ban", days: d, alsoDeleteContent: g.contentExists && g.targetType !== "user" })}>
                              {d} gün ban
                            </button>
                            <button type="button" disabled={busy} className={`${btn} border-[#FECACA] text-[#C2410C]`}
                              onClick={() => void resolve(g, { action: "ban", days: null, alsoDeleteContent: g.contentExists && g.targetType !== "user" }, "Hesap kalıcı olarak banlanacak.")}>
                              Kalıcı ban
                            </button>
                            <button type="button" disabled={busy} className={`${btn} border-[#C2410C] bg-[#C2410C] text-white`}
                              onClick={() => void resolve(g, { action: "delete_user" }, "Kullanıcı ve tüm verileri KALICI olarak silinecek. Geri alınamaz.")}>
                              Kullanıcıyı sil
                            </button>
                          </>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-[#5B6B7C]">
                        Yaptırımlar içerik hâlâ duruyorsa içeriği de kaldırır. Hedef kullanıcıya ve şikayet edenlere bildirim gider.
                      </p>
                    </div>
                  )}
                </div>

                <aside className="rounded-xl border border-[#D5DEE8] p-3">
                  {g.targetUser ? (
                    <>
                      <div className="flex items-center gap-2">
                        {g.targetUser.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={g.targetUser.avatarUrl} alt="" className="h-9 w-9 rounded-full object-cover" />
                        ) : (
                          <div className="grid h-9 w-9 place-items-center rounded-full bg-[#E5F0FF] text-sm font-bold text-[#0654C7]">
                            {g.targetUser.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <Link href={`/sosyal/u/${g.targetUser.username}`} target="_blank" className="block truncate text-sm font-semibold">
                            {g.targetUser.name} @{g.targetUser.username}
                          </Link>
                          <p className="truncate text-xs text-[#5B6B7C]">{g.targetUser.email}</p>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-[#5B6B7C]">
                        Toplam {g.targetUser.reportCount} şikayet · {g.targetUser.postCount} gönderi
                      </p>
                      <div className="mt-3">
                        <UserModeration
                          userId={g.targetUser.id}
                          isAdmin={g.targetUser.role === "ADMIN"}
                          restrictions={g.targetUser.restrictions}
                          onDone={(m) => {
                            setMessage(m);
                            void load();
                          }}
                        />
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-[#5B6B7C]">Hedef kullanıcı silinmiş.</p>
                  )}
                </aside>
              </div>
            </article>
          );
        })}
      </div>
    </AdminGate>
  );
}
