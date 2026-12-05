"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== repeat) {
      setError("Şifreler eşleşmiyor");
      return;
    }
    setState("busy");
    setError(null);
    try {
      const res = await fetch("/api/auth/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Şifre değiştirilemedi");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Şifre değiştirilemedi");
      setState("idle");
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="panel w-full max-w-md p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <BrandMark size="lg" markOnly />
          <h1 className="font-display mt-4 text-[26px] leading-tight">Yeni şifre belirle</h1>
        </div>
        {!token ? (
          <p className="notice notice-error mt-6">Bağlantı geçersiz. E-postadaki bağlantıyı eksiksiz açtığından emin ol.</p>
        ) : state === "done" ? (
          <div className="mt-6 text-center">
            <CheckCircle2 size={40} className="mx-auto text-[var(--good,#15803d)]" />
            <p className="mt-3 font-semibold">Şifren güncellendi.</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Güvenliğin için tüm cihazlardaki oturumların kapatıldı. Yeni şifrenle giriş yapabilirsin.
            </p>
            <Link href="/map" className="btn btn-primary mt-5 w-full">
              Uygulamaya dön
            </Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-3">
            <label className="block">
              <span className="field-label">Yeni şifre</span>
              <input
                required
                type="password"
                minLength={6}
                maxLength={100}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="field"
                autoComplete="new-password"
                placeholder="En az 6 karakter"
              />
            </label>
            <label className="block">
              <span className="field-label">Yeni şifre (tekrar)</span>
              <input
                required
                type="password"
                minLength={6}
                value={repeat}
                onChange={(e) => setRepeat(e.target.value)}
                className="field"
                autoComplete="new-password"
              />
            </label>
            {error ? <p className="notice notice-error">{error}</p> : null}
            <button type="submit" disabled={state === "busy"} className="btn btn-primary btn-lg w-full">
              {state === "busy" ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
              Şifreyi değiştir
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
