"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowRight, Camera, Loader2 } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented, Sheet } from "@/components/ui/Sheet";
import { UsernameField } from "@/components/account/UsernameField";
import { useUsernameCheck } from "@/components/account/useUsernameCheck";
import { uploadFile } from "@/components/social/types";
import type { AuthUser } from "@/lib/types";

type Mode = "login" | "register";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser, mode: Mode) => void;
};

export function AuthModal({ open, onClose, onSuccess }: Props) {
  const [mode, setMode] = useState<Mode>("login");
  /** Kayıttan sonra ST Sosyal profilini tamamlama adımı */
  const [created, setCreated] = useState<AuthUser | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);
  /** Şifremi unuttum görünümü */
  const [forgot, setForgot] = useState(false);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const usernameTouched = useRef(false);
  const usernameStatus = useUsernameCheck(username);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Ad yazılırken kullanıcı adı önerisi (kullanıcı kendisi değiştirmediyse)
  useEffect(() => {
    if (mode !== "register" || usernameTouched.current || name.trim().length < 2) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      fetch(`/api/auth/username?name=${encodeURIComponent(name.trim())}`)
        .then((r) => r.json())
        .then((d: { suggestion?: string | null }) => {
          if (!cancelled && !usernameTouched.current && d.suggestion) setUsername(d.suggestion);
        })
        .catch(() => undefined);
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [name, mode]);

  function finish(user: AuthUser) {
    onSuccess(user, "register");
    window.dispatchEvent(new Event("st-auth-changed"));
    setCreated(null);
    onClose();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (mode === "register" && usernameStatus.state === "error") {
      setError(usernameStatus.message);
      return;
    }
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
                username,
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
      if (mode === "register") {
        setVerificationSent(Boolean(data.verificationSent));
        setCreated(data.user);
        return;
      }
      onSuccess(data.user, mode);
      window.dispatchEvent(new Event("st-auth-changed"));
      onClose();
    } catch {
      setError("Bağlantı hatası");
    } finally {
      setLoading(false);
    }
  }

  if (created) {
    return (
      <Sheet open={open} onClose={() => finish(created)} maxWidth="max-w-md" zIndex={2400} hideHeader>
        <CompleteProfile user={created} onDone={finish} verificationSent={verificationSent} />
      </Sheet>
    );
  }

  if (forgot) {
    return (
      <Sheet open={open} onClose={onClose} maxWidth="max-w-md" zIndex={2400} hideHeader>
        <ForgotPassword initialEmail={email} onBack={() => setForgot(false)} />
      </Sheet>
    );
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
              <UsernameField
                value={username}
                onChange={(v) => {
                  usernameTouched.current = true;
                  setUsername(v);
                }}
                status={usernameStatus}
                required
              />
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
          {mode === "login" ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setForgot(true);
              }}
              className="-mt-1 block text-[13px] font-semibold text-[var(--accent)] hover:underline"
            >
              Şifremi unuttum
            </button>
          ) : null}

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
            disabled={
              loading ||
              (mode === "register" &&
                (!acceptedTerms || usernameStatus.state === "checking" || username.length < 3))
            }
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

/** Kayıt sonrası: profil fotoğrafı ve biyografi (atlanabilir). */
function CompleteProfile({
  user,
  onDone,
  verificationSent,
}: {
  user: AuthUser;
  onDone: (user: AuthUser) => void;
  verificationSent?: boolean;
}) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bio, setBio] = useState(user.bio ?? "");
  const [busy, setBusy] = useState<"avatar" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!avatarUrl && !bio.trim()) return onDone(user);
    setBusy("save");
    setError(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio: bio.trim(), avatarUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Kaydedilemedi");
      onDone(d.user);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="pt-4 sm:pt-6">
      <div className="flex flex-col items-center text-center">
        <p className="eyebrow">Hoş geldin @{user.username}</p>
        <h2 className="font-display mt-2 text-[26px] leading-tight">Profilini tamamla</h2>
        <p className="mt-1.5 max-w-xs text-sm text-[var(--muted)]">
          ST Sosyal’de seni böyle görecekler. İstersen sonra Ayarlar’dan değiştirebilirsin.
        </p>
        {verificationSent ? (
          <p className="notice mt-3 text-left text-[13px]">
            {user.email} adresine bir doğrulama bağlantısı gönderdik. Paylaşım ve mesajlaşma için e-postanı doğrula.
          </p>
        ) : null}
        <label className="relative mt-5 cursor-pointer">
          <Avatar name={user.name} src={avatarUrl} size={92} />
          <span className="absolute -bottom-1 -right-1 grid h-8 w-8 place-items-center rounded-full border-2 border-[var(--surface)] bg-[var(--pink)] text-white">
            {busy === "avatar" ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              setBusy("avatar");
              setError(null);
              void uploadFile(file, "avatars")
                .then(setAvatarUrl)
                .catch((err) => setError(err instanceof Error ? err.message : "Yükleme başarısız"))
                .finally(() => setBusy(null));
            }}
          />
        </label>
      </div>
      <label className="mt-6 block">
        <span className="field-label">Biyografi</span>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={160}
          rows={3}
          className="field"
          placeholder="Hangi aracı kullanıyorsun, nerelere gidiyorsun?"
        />
        <span className="mt-1 block text-right text-[11px] text-[var(--faint)]">{bio.length}/160</span>
      </label>
      {error ? <p className="notice notice-error mt-2">{error}</p> : null}
      <div className="mt-4 flex gap-2">
        <button type="button" className="btn btn-ghost btn-lg" onClick={() => onDone(user)}>
          Atla
        </button>
        <button
          type="button"
          className="btn btn-primary btn-lg flex-1"
          disabled={busy !== null}
          onClick={() => void save()}
        >
          {busy === "save" ? "Kaydediliyor…" : "Devam et"}
          <ArrowRight size={18} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}

/** Şifre sıfırlama bağlantısı isteme. */
function ForgotPassword({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/auth/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error ?? "Gönderilemedi");
      setState("sent");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gönderilemedi");
      setState("idle");
    }
  }

  return (
    <div className="pt-4 sm:pt-6">
      <div className="flex flex-col items-center text-center">
        <BrandMark size="lg" markOnly />
        <h2 className="font-display mt-4 text-[26px] leading-tight">Şifreni sıfırla</h2>
        <p className="mt-1.5 max-w-xs text-sm text-[var(--muted)]">
          Hesabının e-posta adresini yaz; sana tek kullanımlık bir sıfırlama bağlantısı gönderelim.
        </p>
      </div>
      {state === "sent" ? (
        <div className="mt-6 space-y-3">
          <p className="notice text-sm">
            Bu adrese kayıtlı bir hesap varsa sıfırlama bağlantısı gönderildi. Bağlantı 1 saat geçerlidir; spam klasörünü
            de kontrol et.
          </p>
          <button type="button" onClick={onBack} className="btn btn-primary w-full">
            Girişe dön
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="field-label">E-posta</span>
            <input
              required
              autoFocus
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field"
              autoComplete="email"
            />
          </label>
          {error ? <p className="notice notice-error">{error}</p> : null}
          <button type="submit" disabled={state === "sending"} className="btn btn-primary btn-lg w-full">
            {state === "sending" ? <Loader2 size={16} className="animate-spin" /> : null}
            Bağlantı gönder
          </button>
          <button type="button" onClick={onBack} className="btn btn-quiet w-full">
            Girişe dön
          </button>
        </form>
      )}
    </div>
  );
}
