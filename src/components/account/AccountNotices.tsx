"use client";

import { useState } from "react";
import { MailWarning, ShieldAlert } from "lucide-react";
import type { AuthUser } from "@/lib/types";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

/** E-posta doğrulama ve aktif kısıtlama uyarıları. */
export function AccountNotices({ user, className = "" }: { user: AuthUser | null; className?: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | string>("idle");
  if (!user) return null;
  const r = user.restrictions;
  const limits: string[] = [];
  if (r?.bannedUntil) limits.push(`Hesabın ${fmt(r.bannedUntil)} tarihine kadar askıda`);
  if (r?.postBanUntil) limits.push(`Paylaşım yasağı: ${fmt(r.postBanUntil)}`);
  if (r?.commentBanUntil) limits.push(`Yorum yasağı: ${fmt(r.commentBanUntil)}`);
  if (r?.followBanUntil) limits.push(`Takip yasağı: ${fmt(r.followBanUntil)}`);
  if (r?.dmBanUntil) limits.push(`Mesaj yasağı: ${fmt(r.dmBanUntil)}`);

  async function resend() {
    setState("sending");
    const res = await fetch("/api/auth/verify-email/resend", { method: "POST" });
    const d = await res.json().catch(() => ({}));
    setState(res.ok ? "sent" : (d.error ?? "Gönderilemedi"));
  }

  if (!user.verificationRequired && !limits.length) return null;
  return (
    <div className={`space-y-2 ${className}`}>
      {user.verificationRequired ? (
        <div className="notice flex flex-wrap items-center gap-3">
          <MailWarning size={17} className="shrink-0 text-[var(--pink)]" />
          <p className="min-w-0 flex-1 text-sm">
            <b>E-posta adresini doğrula.</b> Paylaşım, yorum ve mesaj için {user.email} adresine gönderdiğimiz bağlantıya
            dokun.
            {state !== "idle" && state !== "sending" ? (
              <span className="mt-1 block text-xs text-[var(--muted)]">
                {state === "sent" ? "Yeni bağlantı gönderildi. Gelen kutunu (ve spam klasörünü) kontrol et." : state}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            disabled={state === "sending" || state === "sent"}
            onClick={() => void resend()}
            className="btn btn-ghost btn-sm"
          >
            Tekrar gönder
          </button>
        </div>
      ) : null}
      {limits.length ? (
        <div className="notice notice-error flex gap-3">
          <ShieldAlert size={17} className="shrink-0" />
          <div className="text-sm">
            <b>Hesabında topluluk kuralları nedeniyle kısıtlama var.</b>
            <ul className="mt-1 list-disc pl-4">
              {limits.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  );
}
