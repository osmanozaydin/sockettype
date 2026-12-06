"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Flag,
  Loader2,
  Lock,
  MoreVertical,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Send,
  ShieldCheck,
  ShieldOff,
  Trash2,
} from "lucide-react";
import { describeCall, type CallLog } from "@/lib/call-format";
import { useCall } from "@/components/calls/CallProvider";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { ReportDialog, type ReportRequest } from "@/components/social/ReportDialog";
import { decrypt, ensureDevice, safetyNumber, sendEncrypted, type DeviceKey, type PeerDevice } from "@/lib/e2e";
import { socialApi } from "@/lib/social-client";

type Other = { id: string; name: string; username: string; avatarUrl: string | null };
type RawMessage = {
  id: string;
  senderId: string;
  senderDeviceId: string;
  senderPublicKey: string | null;
  createdAt: string;
  nonce: string | null;
  ciphertext: string | null;
};
type Message = {
  id: string;
  senderId: string;
  createdAt: string;
  text: string | null;
  pending?: boolean;
  /** Sohbet akışına karışan sesli arama kaydı */
  call?: CallLog;
};

function callItems(calls: CallLog[] | undefined): Message[] {
  return (calls ?? []).map((c) => ({ id: `call:${c.id}`, senderId: c.callerId, createdAt: c.createdAt, text: null, call: c }));
}

/** Mesaj + arama listelerini id'ye göre birleştirip zamana göre sıralar (aynı id'li kayıt güncellenir). */
function mergeItems(prev: Message[], extra: Message[]) {
  if (!extra.length) return prev;
  const map = new Map(prev.map((m) => [m.id, m]));
  for (const m of extra) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

const realMessages = (list: Message[]) => list.filter((m) => !m.call);

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86400_000);
  if (d.toDateString() === today.toDateString()) return "Bugün";
  if (d.toDateString() === y.toDateString()) return "Dün";
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function ChatView({ conversationId }: { conversationId: string }) {
  const router = useRouter();
  const [meId, setMeId] = useState<string | null>(null);
  const [key, setKey] = useState<DeviceKey | null>(null);
  const [other, setOther] = useState<Other | null>(null);
  const { call: startCall } = useCall();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [otherReadAt, setOtherReadAt] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const [headerMenu, setHeaderMenu] = useState(false);
  const [report, setReport] = useState<ReportRequest | null>(null);
  const [safety, setSafety] = useState<{ groups: string[]; mine: PeerDevice[]; theirs: PeerDevice[] } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastAt = useRef<string | null>(null);

  const decode = useCallback(
    (rows: RawMessage[], k: DeviceKey): Message[] =>
      rows.map((m) => ({ id: m.id, senderId: m.senderId, createdAt: m.createdAt, text: decrypt(m, k) })),
    [],
  );

  // İlk yükleme: oturum, cihaz anahtarı ve son mesajlar
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const me = await fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null }));
      if (!me.user) return router.replace("/sosyal/mesajlar");
      if (cancelled) return;
      setMeId(me.user.id);
      try {
        const k = await ensureDevice(me.user.id);
        if (cancelled) return;
        setKey(k);
        const res = await fetch(`/api/dm/conversations/${conversationId}/messages?deviceId=${k.deviceId}`);
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error ?? "Sohbet açılamadı");
        if (cancelled) return;
        setOther(d.other);
        setOtherReadAt(d.otherLastReadAt);
        const list = decode(d.messages ?? [], k);
        setMessages(mergeItems(list, callItems(d.calls)));
        setHasOlder((d.messages ?? []).length >= 60);
        lastAt.current = list.at(-1)?.createdAt ?? null;
        void fetch(`/api/dm/conversations/${conversationId}/read`, { method: "POST" });
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Sohbet açılamadı");
          setMessages([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [conversationId, router, decode]);

  // Yeni mesajları ve okundu bilgisini düzenli aralıkla çek
  useEffect(() => {
    if (!key) return;
    let stop = false;
    const tick = async () => {
      if (document.hidden) return;
      const after = lastAt.current ? `&after=${encodeURIComponent(lastAt.current)}` : "";
      const d = await fetch(`/api/dm/conversations/${conversationId}/messages?deviceId=${key.deviceId}${after}`)
        .then((r) => r.json())
        .catch(() => null);
      if (stop || !d?.messages) return;
      setOtherReadAt(d.otherLastReadAt);
      const fresh = decode(d.messages, key);
      const calls = callItems(d.calls);
      if (!fresh.length && !calls.length) return;
      if (fresh.length) lastAt.current = fresh.at(-1)!.createdAt;
      setMessages((prev) => {
        const ids = new Set((prev ?? []).map((m) => m.id));
        // Gönderdiğimiz (zaten listede olan) mesajları ezme; aramalar güncellenebilir
        return mergeItems(prev ?? [], [...fresh.filter((m) => !ids.has(m.id)), ...calls]);
      });
      if (fresh.some((m) => m.senderId !== meId)) {
        void fetch(`/api/dm/conversations/${conversationId}/read`, { method: "POST" });
      }
    };
    const t = setInterval(() => void tick(), 4000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [key, conversationId, decode, meId]);

  const count = messages?.length ?? 0;

  async function callAgain() {
    if (!other) return;
    const err = await startCall({ id: other.id, name: other.name, username: other.username, avatarUrl: other.avatarUrl });
    if (err) setError(err);
  }
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [count]);

  async function loadOlder() {
    const first = realMessages(messages ?? [])[0];
    if (!key || !first) return;
    const d = await fetch(
      `/api/dm/conversations/${conversationId}/messages?deviceId=${key.deviceId}&before=${encodeURIComponent(first.createdAt)}`,
    ).then((r) => r.json());
    const older = decode(d.messages ?? [], key);
    setHasOlder(older.length >= 60);
    setMessages((prev) => mergeItems(prev ?? [], [...older, ...callItems(d.calls)]));
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !key || !meId || !other) return;
    setSending(true);
    setError(null);
    const tempId = `tmp-${Date.now()}`;
    setMessages((prev) => [...(prev ?? []), { id: tempId, senderId: meId, createdAt: new Date().toISOString(), text: body, pending: true }]);
    setText("");
    try {
      const r = await sendEncrypted(conversationId, [meId, other.id], body, key);
      lastAt.current = r.createdAt;
      setMessages((prev) => (prev ?? []).map((m) => (m.id === tempId ? { ...m, id: r.id, createdAt: r.createdAt, pending: false } : m)));
    } catch (err) {
      setMessages((prev) => (prev ?? []).filter((m) => m.id !== tempId));
      setText(body);
      setError(err instanceof Error ? err.message : "Mesaj gönderilemedi");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    setMenu(null);
    if (!window.confirm("Mesaj iki taraf için de silinsin mi?")) return;
    const res = await fetch(`/api/dm/messages/${id}`, { method: "DELETE" });
    if (res.ok) setMessages((prev) => (prev ?? []).filter((m) => m.id !== id));
  }

  async function openSafety() {
    if (!meId || !other) return;
    setHeaderMenu(false);
    const d = await fetch(`/api/dm/devices?userIds=${meId},${other.id}`).then((r) => r.json());
    const devices = (d.devices ?? []) as PeerDevice[];
    setSafety({
      groups: safetyNumber(devices.map((x) => x.publicKey)),
      mine: devices.filter((x) => x.userId === meId),
      theirs: devices.filter((x) => x.userId === other.id),
    });
  }

  async function block() {
    if (!other) return;
    setHeaderMenu(false);
    if (!window.confirm(`@${other.username} engellensin mi? Birbirinize mesaj gönderemezsiniz.`)) return;
    await socialApi.setBlocked(other.id, true).catch(() => undefined);
    router.push("/sosyal/mesajlar");
  }

  const lastMine = [...(messages ?? [])].reverse().find((m) => m.senderId === meId && !m.pending && !m.call);
  const seen = lastMine && otherReadAt && new Date(otherReadAt) >= new Date(lastMine.createdAt);

  return (
    <div className="flex h-dvh flex-col bg-[var(--bg)]">
      <header className="flex items-center gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-3 py-2.5">
        <Link href="/sosyal/mesajlar" className="btn btn-quiet btn-icon" aria-label="Mesajlar">
          <ArrowLeft size={18} />
        </Link>
        {other ? (
          <Link href={`/sosyal/u/${other.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
            <Avatar name={other.name} src={other.avatarUrl} size={36} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold">{other.name}</span>
              <span className="flex items-center gap-1 text-xs text-[var(--muted)]">
                <Lock size={11} /> Uçtan uca şifreli
              </span>
            </span>
          </Link>
        ) : (
          <span className="flex-1" />
        )}
        {other ? (
          <button
            type="button"
            onClick={async () => {
              const err = await startCall({
                id: other.id,
                name: other.name,
                username: other.username,
                avatarUrl: other.avatarUrl,
              });
              if (err) setError(err);
            }}
            className="btn btn-quiet btn-icon"
            aria-label="Sesli ara"
            title="Sesli ara"
          >
            <Phone size={18} />
          </button>
        ) : null}
        <div className="relative">
          <button type="button" onClick={() => setHeaderMenu((m) => !m)} className="btn btn-quiet btn-icon" aria-label="Sohbet seçenekleri">
            <MoreVertical size={18} />
          </button>
          {headerMenu && other ? (
            <div className="absolute right-0 top-10 z-30 w-60 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] py-1 shadow-xl">
              <button type="button" onClick={() => void openSafety()} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-[var(--surface-hover)]">
                <ShieldCheck size={15} /> Güvenlik numarasını doğrula
              </button>
              <button
                type="button"
                onClick={() => {
                  setHeaderMenu(false);
                  setReport({ targetType: "user", targetId: other.id, user: { id: other.id, username: other.username } });
                }}
                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-[var(--surface-hover)]"
              >
                <Flag size={15} /> Hesabı şikayet et
              </button>
              <button type="button" onClick={() => void block()} className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-[var(--bad)] hover:bg-[var(--surface-hover)]">
                <ShieldOff size={15} /> Engelle
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3 py-4" onClick={() => setMenu(null)}>
        <div className="mx-auto max-w-2xl space-y-1.5">
          <p className="mx-auto mb-4 max-w-sm rounded-[12px] bg-[var(--surface-2)] px-3 py-2 text-center text-xs text-[var(--muted)]">
            <Lock size={11} className="mr-1 inline" />
            Mesajlar yalnızca bu sohbetteki cihazlarda çözülür. Sunucu yalnızca şifreli veriyi saklar.
          </p>
          {hasOlder ? (
            <button type="button" onClick={() => void loadOlder()} className="btn btn-ghost btn-sm mx-auto mb-2 block">
              Önceki mesajlar
            </button>
          ) : null}
          {messages === null ? (
            <div className="grid place-items-center py-16">
              <Loader2 className="animate-spin text-[var(--muted)]" />
            </div>
          ) : messages.length === 0 ? (
            <p className="py-16 text-center text-sm text-[var(--muted)]">Bir merhaba gönder 👋</p>
          ) : (
            messages.map((m, i) => {
              const mine = m.senderId === meId;
              const showDay = i === 0 || dayLabel(messages[i - 1].createdAt) !== dayLabel(m.createdAt);
              return (
                <div key={m.id}>
                  {showDay ? (
                    <p className="my-3 text-center text-[11px] font-semibold uppercase tracking-wide text-[var(--faint)]">
                      {dayLabel(m.createdAt)}
                    </p>
                  ) : null}
                  {m.call ? (
                    <CallBubble call={m.call} meId={meId} onCall={() => void callAgain()} />
                  ) : (
                  <div className={`group relative flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!m.pending) setMenu(menu === m.id ? null : m.id);
                      }}
                      className={`max-w-[78%] cursor-default rounded-[18px] px-3.5 py-2 text-[15px] leading-snug ${
                        mine ? "rounded-br-[6px] bg-[var(--ink)] text-[var(--bg)]" : "rounded-bl-[6px] bg-[var(--surface-2)]"
                      } ${m.pending ? "opacity-60" : ""}`}
                    >
                      {m.text !== null ? (
                        <span className="whitespace-pre-wrap break-words">{m.text}</span>
                      ) : (
                        <span className="italic opacity-70">
                          Bu mesaj, bu cihaz eklenmeden önce gönderildiği için burada okunamıyor.
                        </span>
                      )}
                      <span className={`mt-0.5 block text-right text-[10px] ${mine ? "opacity-60" : "text-[var(--faint)]"}`}>
                        {new Date(m.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    {menu === m.id ? (
                      <div className={`absolute top-full z-20 mt-1 w-48 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] py-1 shadow-xl ${mine ? "right-0" : "left-0"}`}>
                        {mine ? (
                          <button type="button" onClick={() => void remove(m.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-[var(--bad)] hover:bg-[var(--surface-hover)]">
                            <Trash2 size={14} /> Herkesten sil
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setMenu(null);
                              setReport({
                                targetType: "message",
                                targetId: m.id,
                                messageText: m.text ?? undefined,
                                user: other ? { id: other.id, username: other.username } : undefined,
                              });
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-[var(--surface-hover)]"
                          >
                            <Flag size={14} /> Mesajı şikayet et
                          </button>
                        )}
                      </div>
                    ) : null}
                  </div>
                  )}
                  {lastMine?.id === m.id && seen ? (
                    <p className="mt-0.5 text-right text-[11px] text-[var(--faint)]">Görüldü</p>
                  ) : null}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <form onSubmit={send} className="border-t border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
        {error ? <p className="mx-auto mb-2 max-w-2xl text-sm text-[var(--bad)]">{error}</p> : null}
        <div className="mx-auto flex max-w-2xl items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            maxLength={4000}
            placeholder={key ? "Mesaj yaz…" : "Şifreleme hazırlanıyor…"}
            disabled={!key || !other}
            className="field max-h-32 min-h-[44px] flex-1 resize-none py-2.5"
          />
          <button type="submit" disabled={!text.trim() || sending || !key} className="btn btn-social btn-icon h-11 w-11" aria-label="Gönder">
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
          </button>
        </div>
      </form>

      {safety ? (
        <Sheet
          open
          onClose={() => setSafety(null)}
          eyebrow="Güvenlik"
          title="Güvenlik numarası"
          description={`Bu numara @${other?.username} kişisinin ekranındakiyle aynıysa mesajlarınız araya kimse girmeden şifreleniyor demektir. Bir cihaz eklenir ya da kaldırılırsa numara değişir.`}
        >
          <div className="grid grid-cols-3 gap-2 rounded-[14px] bg-[var(--surface-2)] p-4 text-center font-mono text-[17px] tracking-wider">
            {safety.groups.map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </div>
          <p className="mt-4 text-xs font-semibold text-[var(--muted)]">Senin cihazların ({safety.mine.length})</p>
          <ul className="mt-1 text-sm">
            {safety.mine.map((d) => (
              <li key={d.id}>{d.label}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs font-semibold text-[var(--muted)]">@{other?.username} cihazları ({safety.theirs.length})</p>
          <ul className="mt-1 text-sm">
            {safety.theirs.length ? safety.theirs.map((d) => <li key={d.id}>{d.label}</li>) : <li className="text-[var(--muted)]">Henüz şifreli mesajlaşmayı açmadı</li>}
          </ul>
        </Sheet>
      ) : null}

      <ReportDialog request={report} onClose={() => setReport(null)} onBlocked={() => router.push("/sosyal/mesajlar")} />
    </div>
  );
}

function CallBubble({ call, meId, onCall }: { call: CallLog; meId: string | null; onCall: () => void }) {
  const d = describeCall(call, meId);
  const Icon = d.answered ? (d.outgoing ? PhoneOutgoing : PhoneIncoming) : d.missed ? PhoneMissed : PhoneOutgoing;
  return (
    <div className={`flex ${d.outgoing ? "justify-end" : "justify-start"}`}>
      <button
        type="button"
        onClick={onCall}
        title="Tekrar ara"
        className={`flex min-w-[220px] max-w-[78%] items-center gap-3 rounded-[18px] border border-[var(--line)] px-3 py-2.5 text-left transition hover:bg-[var(--surface-hover)] ${
          d.outgoing ? "rounded-br-[6px] bg-[var(--surface)]" : "rounded-bl-[6px] bg-[var(--surface-2)]"
        }`}
      >
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${
            d.missed ? "bg-[var(--danger-soft)] text-[var(--danger)]" : "bg-[var(--teal-soft)] text-[var(--teal)]"
          }`}
        >
          <Icon size={17} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] font-semibold">{d.title}</span>
          <span className={`block text-xs ${d.missed ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}>{d.detail}</span>
        </span>
        <span className="self-end text-[10px] text-[var(--faint)]">
          {new Date(call.createdAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })}
        </span>
      </button>
    </div>
  );
}
