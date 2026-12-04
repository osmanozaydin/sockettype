"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowRight } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { Segmented, Sheet } from "@/components/ui/Sheet";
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
    <Sheet open={open} onClose={onClose} maxWidth="max-w-md" zIndex={2400} hideHeader>
      <div className="relative pt-4 sm:pt-6">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-[#3d8bff]/25 hidden blur-3xl" />
        <div className="relative flex flex-col items-center text-center">
          <BrandMark size="lg" markOnly />
          <h2 className="font-display mt-4 text-[28px] leading-tight">
            {mode === "login" ? "Tekrar hoş geldin" : "Aramıza katıl"}
          </h2>
          <p className="mt-1.5 max-w-xs text-sm text-[var(--muted)]">
            {mode === "login"
              ? "Favorilerin, araçların ve rotaların seni bekliyor."
              : "18 yaş ve üzeri kullanıcılar kayıt olabilir."}
          </p>
        </div>

        <Segmented
          className="relative mt-6"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setError(null);
          }}
          items={[
            { id: "login", label: "Giriş yap" },
            { id: "register", label: "Kayıt ol" },
          ]}
        />

        <form onSubmit={submit} className="relative mt-5 space-y-3">
          {mode === "register" && (
            <>
              <label className="block">
                <span className="field-label">Ad Soyad</span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field"
                  autoComplete="name"
                />
              </label>
              <label className="block">
                <span className="field-label">Doğum tarihi</span>
                <input
                  required
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="field"
                />
              </label>
            </>
          )}
          <label className="block">
            <span className="field-label">E-posta</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              autoComplete="email"
              placeholder="ornek@mail.com"
            />
          </label>
          <label className="block">
            <span className="field-label">Şifre</span>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="field"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              placeholder="En az 6 karakter"
            />
          </label>

          {mode === "register" && (
            <label className="flex items-start gap-3 rounded-[14px] bg-black/[0.03] p-3 text-[13px] leading-relaxed text-[var(--muted)]">
              <input
                required
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="check mt-0.5"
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

          {error && <p className="notice notice-error">{error}</p>}

          <button
            type="submit"
            disabled={loading || (mode === "register" && !acceptedTerms)}
            className="btn btn-primary btn-lg mt-2 w-full"
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#041021]/25 border-t-[#041021]" />
            ) : (
              <>
                {mode === "login" ? "Giriş yap" : "Hesap oluştur"}
                <ArrowRight size={18} strokeWidth={2.4} />
              </>
            )}
          </button>
        </form>
      </div>
    </Sheet>
  );
}
