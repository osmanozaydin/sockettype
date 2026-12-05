"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import {
  REPORT_REASON_OPTIONS,
  socialApi,
  type ReportReason,
  type ReportTarget,
} from "@/lib/social-client";

export type ReportRequest = {
  targetType: ReportTarget;
  targetId: string;
  /** Uçtan uca şifreli mesajlarda şikayet edenin gördüğü metin */
  messageText?: string;
  /** Şikayetin sonunda engelleme önerisi için */
  user?: { id: string; username: string };
};

const TITLE: Record<ReportTarget, string> = {
  post: "Gönderiyi şikayet et",
  comment: "Yorumu şikayet et",
  story: "Hikayeyi şikayet et",
  user: "Hesabı şikayet et",
  station_comment: "Yorumu şikayet et",
  message: "Mesajı şikayet et",
};

export function ReportDialog({
  request,
  onClose,
  onBlocked,
}: {
  request: ReportRequest | null;
  onClose: () => void;
  onBlocked?: (userId: string) => void;
}) {
  if (!request) return null;
  return <ReportPanel key={`${request.targetType}:${request.targetId}`} request={request} onClose={onClose} onBlocked={onBlocked} />;
}

function ReportPanel({
  request,
  onClose,
  onBlocked,
}: {
  request: ReportRequest;
  onClose: () => void;
  onBlocked?: (userId: string) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function submit() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      await socialApi.report({
        targetType: request.targetType,
        targetId: request.targetId,
        reason,
        details: details.trim() || undefined,
        messageText: request.messageText,
      });
      setDone(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gönderilemedi");
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    if (!request.user) return;
    setBusy(true);
    try {
      await socialApi.setBlocked(request.user.id, true);
      setBlocked(true);
      onBlocked?.(request.user.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Engellenemedi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow="Güvenlik"
      title={done ? "Teşekkürler" : TITLE[request.targetType]}
      zIndex={80}
      footer={
        done ? (
          <div className="flex gap-2 pb-3 sm:pb-0">
            {request.user && !blocked ? (
              <button type="button" disabled={busy} onClick={() => void block()} className="btn btn-ghost flex-1">
                @{request.user.username} kişisini engelle
              </button>
            ) : null}
            <button type="button" onClick={onClose} className="btn btn-primary flex-1">
              Tamam
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!reason || busy}
            onClick={() => void submit()}
            className="btn btn-primary mb-3 w-full sm:mb-0"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : null}
            Şikayeti gönder
          </button>
        )
      }
    >
      {error ? <p className="notice notice-error mb-3">{error}</p> : null}
      {done ? (
        <div className="py-4 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--good-soft,#e7f7ee)] text-[var(--good,#15803d)]">
            <Check size={22} />
          </span>
          <p className="mt-3 font-semibold">Şikayetin moderasyon ekibine iletildi.</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            İnceleme sonucunu bildirimlerinden görebilirsin. Şikayet ettiğin kişiye adın gösterilmez.
          </p>
          {blocked ? <p className="mt-3 text-sm font-semibold">@{request.user?.username} engellendi.</p> : null}
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-[var(--muted)]">Neden şikayet ediyorsun?</p>
          <div className="space-y-1.5">
            {REPORT_REASON_OPTIONS.map((o) => (
              <label
                key={o.id}
                className={`flex cursor-pointer items-start gap-3 rounded-[12px] border px-3 py-2.5 transition ${
                  reason === o.id ? "border-[var(--ink)] bg-[var(--surface-2)]" : "border-[var(--line)] hover:bg-[var(--surface-hover)]"
                }`}
              >
                <input
                  type="radio"
                  name="report-reason"
                  checked={reason === o.id}
                  onChange={() => setReason(o.id)}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-semibold">{o.label}</span>
                  <span className="block text-xs text-[var(--muted)]">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Ek açıklama (isteğe bağlı)"
            className="field mt-3 w-full resize-none py-2"
          />
          {request.targetType === "message" ? (
            <p className="mt-2 text-xs text-[var(--muted)]">
              Mesajlar uçtan uca şifrelidir. Şikayet ettiğinde yalnızca bu mesajın metni moderasyona iletilir.
            </p>
          ) : null}
        </>
      )}
    </Sheet>
  );
}
