"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import type { AuthUser } from "@/lib/types";

type Mode = "login" | "register";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser, mode: Mode) => void;
};

export function AuthModal({ open, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "login"
            ? { email, password }
            : {
                name,
                email,
                password,
                birthDate,
                acceptedTerms: true as const,
              },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "İşlem başarısız");
        return;
      }
      onSuccess(data.user, mode);
      onClose();
    } catch {
      setError("Bağlantı hatası");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[2000] grid place-items-end bg-[rgba(18,32,26,0.45)] p-0 backdrop-blur-sm sm:place-items-center sm:p-4">
      <div className="animate-rise mobile-sheet max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--line)] bg-[var(--bg-elevated)] p-5 shadow-[var(--map-shadow)] sm:rounded-3xl sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <BrandMark size="md" className="mb-3" />
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-bold">
              {mode === "login" ? "Giriş yap" : "Hesap oluştur"}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {mode === "login"
                ? "Favorilerini ve ST Sosyal’i kullanmaya devam et."
                : "18 yaş ve üzeri kullanıcılar kayıt olabilir."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm text-[var(--muted)] hover:bg-[var(--bg)]"
          >
            Kapat
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === "register" && (
            <>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted)]">Ad Soyad</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--muted)]">Doğum tarihi</span>
                <input
                  required
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
                />
              </label>
            </>
          )}
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">E-posta</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block text-[var(--muted)]">Şifre</span>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl border border-[var(--line)] bg-white px-4 py-3 outline-none ring-[var(--accent)] focus:ring-2"
            />
          </label>

          {mode === "register" && (
            <label className="flex items-start gap-2 text-sm text-[var(--muted)]">
              <input
                required
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1"
              />
              <span>
                <Link href="/yasal/kullanim-kosullari" className="font-semibold text-[var(--accent)]">
                  Kullanım Koşulları
                </Link>{" "}
                ve{" "}
                <Link href="/yasal/gizlilik" className="font-semibold text-[var(--accent)]">
                  Gizlilik Politikası
                </Link>
                ’nı okudum, 18 yaşından büyüğüm.
              </span>
            </label>
          )}

          {error && (
            <p className="rounded-2xl bg-[#fff1eb] px-3 py-2 text-sm text-[var(--danger)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || (mode === "register" && !acceptedTerms)}
            className="w-full rounded-2xl bg-[var(--accent)] px-4 py-3 font-semibold text-white transition hover:bg-[var(--accent-strong)] disabled:opacity-60"
          >
            {loading ? "Bekleyin..." : mode === "login" ? "Giriş Yap" : "Kayıt Ol"}
          </button>
        </form>

        <button
          type="button"
          className="mt-4 w-full text-sm text-[var(--muted)] hover:text-[var(--ink)]"
          onClick={() => {
            setMode(mode === "login" ? "register" : "login");
            setError(null);
          }}
        >
          {mode === "login"
            ? "Hesabın yok mu? Kayıt ol"
            : "Zaten üye misin? Giriş yap"}
        </button>
      </div>
    </div>
  );
}
