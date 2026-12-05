"use client";

import { FormEvent, useState } from "react";
import { Camera, Check, KeyRound, Loader2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { uploadFile } from "@/components/social/types";
import type { AuthUser } from "@/lib/types";
import { UsernameField } from "./UsernameField";
import { useUsernameCheck } from "./useUsernameCheck";

/**
 * Tek profil formu: harita ayarları ve ST Sosyal profili aynı formu kullanır.
 * Fotoğraf, ad, kullanıcı adı, biyografi ve şifre buradan düzenlenir.
 */
export function ProfileForm({
  user,
  onSaved,
}: {
  user: AuthUser;
  onSaved: (user: AuthUser) => void;
}) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user.avatarUrl ?? null);
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState<"save" | "avatar" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const status = useUsernameCheck(username, user.username);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (status.state === "error") return setError(status.message);
    setBusy("save");
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          username: username || undefined,
          bio,
          avatarUrl,
          currentPassword: newPassword ? currentPassword : undefined,
          newPassword: newPassword || undefined,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Kaydedilemedi");
      onSaved(d.user);
      setCurrentPassword("");
      setNewPassword("");
      setPwOpen(false);
      setMessage("Profil güncellendi");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="space-y-4">
      {error ? <p className="notice notice-error">{error}</p> : null}
      {message ? (
        <p className="notice notice-success">
          <Check size={16} className="mt-0.5 shrink-0" />
          {message}
        </p>
      ) : null}

      <div className="panel-2 flex items-center gap-4 p-4">
        <Avatar name={name || user.name} src={avatarUrl} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-semibold">{name || user.name}</p>
          <p className="truncate text-sm text-[var(--muted)]">{user.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <label className="btn btn-ghost btn-sm cursor-pointer">
              {busy === "avatar" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Camera size={14} />
              )}
              {avatarUrl ? "Değiştir" : "Fotoğraf ekle"}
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
                    .catch((err) =>
                      setError(err instanceof Error ? err.message : "Yükleme başarısız"),
                    )
                    .finally(() => setBusy(null));
                }}
              />
            </label>
            {avatarUrl ? (
              <button
                type="button"
                onClick={() => setAvatarUrl(null)}
                className="btn btn-quiet btn-sm"
              >
                Kaldır
              </button>
            ) : null}
          </div>
        </div>
      </div>

      <label className="block">
        <span className="field-label">Ad soyad</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={80}
          required
          className="field"
          autoComplete="name"
        />
      </label>

      <UsernameField value={username} onChange={setUsername} status={status} required />

      <label className="block">
        <span className="field-label">Biyografi</span>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={160}
          rows={3}
          className="field"
          placeholder="Hangi aracı kullanıyorsun, nerelere gidiyorsun?"
        />
        <span className="mt-1 block text-right text-[11px] text-[var(--faint)]">
          {bio.length}/160
        </span>
      </label>

      {pwOpen ? (
        <div className="panel-2 space-y-3 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound size={15} />
            Şifre değiştir
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="field-label">Mevcut şifre</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="field"
                autoComplete="current-password"
                required={Boolean(newPassword)}
              />
            </label>
            <label className="block">
              <span className="field-label">Yeni şifre</span>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="field"
                minLength={6}
                autoComplete="new-password"
              />
            </label>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setPwOpen(true)} className="btn btn-quiet btn-sm">
          <KeyRound size={14} />
          Şifreyi değiştir
        </button>
      )}

      <button
        type="submit"
        disabled={busy !== null || status.state === "checking"}
        className="btn btn-primary btn-lg w-full"
      >
        {busy === "save" ? "Kaydediliyor…" : "Değişiklikleri kaydet"}
      </button>
    </form>
  );
}
