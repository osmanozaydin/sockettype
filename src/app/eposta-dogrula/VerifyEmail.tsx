"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export function VerifyEmail() {
  const token = useSearchParams().get("token") ?? "";
  const [state, setState] = useState<{ kind: "busy" | "ok" | "error"; text?: string }>(
    token ? { kind: "busy" } : { kind: "error", text: "Bağlantı geçersiz." },
  );
  const sent = useRef(false);

  useEffect(() => {
    // Token tek kullanımlık: StrictMode'da iki kez gönderme
    if (!token || sent.current) return;
    sent.current = true;
    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        setState(r.ok ? { kind: "ok", text: d.email } : { kind: "error", text: d.error ?? "Doğrulanamadı" });
      })
      .catch(() => setState({ kind: "error", text: "Bağlantı hatası" }));
  }, [token]);

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="panel w-full max-w-md p-6 text-center sm:p-8">
        <BrandMark size="lg" markOnly />
        {state.kind === "busy" ? (
          <>
            <Loader2 size={36} className="mx-auto mt-6 animate-spin text-[var(--muted)]" />
            <p className="mt-3 font-semibold">E-posta adresin doğrulanıyor…</p>
          </>
        ) : state.kind === "ok" ? (
          <>
            <CheckCircle2 size={40} className="mx-auto mt-6 text-[var(--good,#15803d)]" />
            <h1 className="font-display mt-3 text-[24px]">E-postan doğrulandı</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {state.text ? `${state.text} adresi onaylandı. ` : ""}Artık paylaşım yapabilir, yorum yazabilir ve mesaj
              gönderebilirsin.
            </p>
            <Link href="/sosyal" className="btn btn-primary mt-5 w-full">
              ST Sosyal’e git
            </Link>
          </>
        ) : (
          <>
            <XCircle size={40} className="mx-auto mt-6 text-[var(--bad)]" />
            <h1 className="font-display mt-3 text-[24px]">Doğrulanamadı</h1>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {state.text} Uygulamada giriş yaptıktan sonra “Tekrar gönder” ile yeni bağlantı isteyebilirsin.
            </p>
            <Link href="/sosyal" className="btn btn-ghost mt-5 w-full">
              ST Sosyal’e git
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
