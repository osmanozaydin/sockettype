"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, Camera, Loader2, Pencil, UserCheck, UserPlus } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { CommentsSheet } from "@/components/social/CommentsSheet";
import { PostCard } from "@/components/social/PostCard";
import { uploadImage, type PostItem } from "@/components/social/types";

type Profile = {
  id: string;
  name: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isMe: boolean;
  following: boolean;
};

async function fetchProfile(username: string) {
  const [res, me] = await Promise.all([
    fetch(`/api/social/profile/${encodeURIComponent(username)}`),
    fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null })),
  ]);
  const data = await res.json().catch(() => ({}));
  return {
    viewerId: (me.user?.id ?? null) as string | null,
    error: res.ok ? null : ((data.error as string | undefined) ?? "Profil bulunamadı"),
    profile: (data.profile ?? null) as Profile | null,
    posts: (data.posts ?? []) as PostItem[],
  };
}

export default function SocialProfilePage() {
  const params = useParams<{ username: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const apply = useCallback((r: Awaited<ReturnType<typeof fetchProfile>>) => {
    setViewerId(r.viewerId);
    if (r.error) {
      setError(r.error);
      return;
    }
    setError(null);
    setProfile(r.profile);
    setPosts(r.posts);
  }, []);

  const load = useCallback(
    () => fetchProfile(params.username).then(apply),
    [params.username, apply],
  );

  useEffect(() => {
    let cancelled = false;
    void fetchProfile(params.username).then((r) => {
      if (!cancelled) apply(r);
    });
    return () => {
      cancelled = true;
    };
  }, [params.username, apply]);

  async function toggleFollow() {
    if (!profile) return;
    if (!viewerId) {
      setAuthOpen(true);
      return;
    }
    setFollowBusy(true);
    const res = await fetch("/api/social/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: profile.id }),
    });
    const d = await res.json().catch(() => ({}));
    setFollowBusy(false);
    if (res.ok) {
      setProfile((p) =>
        p
          ? {
              ...p,
              following: d.following,
              followersCount: p.followersCount + (d.following ? 1 : -1),
            }
          : p,
      );
    } else {
      setError(d.error ?? "Takip işlemi başarısız");
    }
  }

  async function toggleLike(post: PostItem) {
    if (!viewerId) {
      setAuthOpen(true);
      return;
    }
    const res = await fetch(`/api/social/posts/${post.id}/like`, { method: "POST" });
    const d = await res.json();
    if (!res.ok) return;
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, likedByMe: d.liked, likeCount: d.likeCount } : p)),
    );
  }

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 md:pt-8">
        <Link href="/sosyal" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          ST Sosyal
        </Link>
        {error && !profile ? (
          <div className="panel mt-6 px-6 py-12 text-center">
            <p className="font-semibold">{error}</p>
            <Link href="/sosyal" className="btn btn-ghost btn-sm mt-4">
              Akışa dön
            </Link>
          </div>
        ) : profile ? (
          <>
            <div className="panel mt-5 overflow-hidden">
              <div className="relative h-24 border-b border-[var(--line)] bg-[var(--bg-sunken)] md:h-28">
                <div className="grid-lines" />
              </div>
              <div className="px-5 pb-5 md:px-6">
                <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
                  <span className="rounded-full border-4 border-[var(--surface)]">
                    <Avatar name={profile.name} src={profile.avatarUrl} size={80} />
                  </span>
                  {profile.isMe ? (
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="btn btn-ghost btn-sm"
                    >
                      <Pencil size={14} />
                      Profili düzenle
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={followBusy}
                      onClick={() => void toggleFollow()}
                      className={`btn btn-sm ${profile.following ? "btn-ghost" : "btn-social"}`}
                    >
                      {profile.following ? <UserCheck size={15} /> : <UserPlus size={15} />}
                      {profile.following ? "Takiptesin" : "Takip et"}
                    </button>
                  )}
                </div>
                <h1 className="font-display mt-4 text-[26px] leading-tight">{profile.name}</h1>
                <p className="text-sm text-[var(--muted)]">@{profile.username}</p>
                {profile.bio ? (
                  <p className="mt-3 max-w-lg whitespace-pre-wrap text-[14.5px] leading-relaxed text-[var(--ink-2)]">
                    {profile.bio}
                  </p>
                ) : null}
                <p className="eyebrow mt-3">
                  Katılım ·{" "}
                  {new Date(profile.createdAt).toLocaleDateString("tr-TR", {
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="grid grid-cols-3 border-t border-[var(--line)]">
                {(
                  [
                    ["Gönderi", profile.postsCount],
                    ["Takipçi", profile.followersCount],
                    ["Takip", profile.followingCount],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="border-r border-[var(--line)] py-3 text-center last:border-r-0">
                    <p className="num text-[18px] font-semibold tracking-tight">{v}</p>
                    <p className="eyebrow mt-0.5">{k}</p>
                  </div>
                ))}
              </div>
            </div>

            {error ? <p className="notice notice-error mt-4">{error}</p> : null}

            <div className="mt-5 space-y-3">
              {posts.length === 0 && (
                <p className="panel px-6 py-12 text-center text-sm text-[var(--muted)]">
                  {profile.isMe ? "Henüz paylaşım yapmadın." : "Henüz gönderi yok."}
                </p>
              )}
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  viewerId={viewerId}
                  onLike={(p) => void toggleLike(p)}
                  onComments={(p) => setCommentsFor(p.id)}
                  onDeleted={(id) => {
                    setPosts((prev) => prev.filter((p) => p.id !== id));
                    setProfile((p) => (p ? { ...p, postsCount: Math.max(0, p.postsCount - 1) } : p));
                  }}
                  onTag={(q) => router.push(`/sosyal?${q}`)}
                />
              ))}
            </div>
          </>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="skeleton h-64 rounded-[14px]" />
            <div className="skeleton h-28 rounded-[14px]" />
          </div>
        )}
      </main>

      {profile?.isMe && editOpen ? (
        <EditProfileSheet
          open
          profile={profile}
          onClose={() => setEditOpen(false)}
          onSaved={(username) => {
            setEditOpen(false);
            if (username !== params.username) router.replace(`/sosyal/u/${username}`);
            else void load();
          }}
        />
      ) : null}

      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(viewerId)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => {
          setCommentsFor(null);
          setAuthOpen(true);
        }}
        onCountChange={(id, count) =>
          setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, commentCount: count } : p)))
        }
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => void load()}
      />
    </div>
  );
}

function EditProfileSheet({
  open,
  profile,
  onClose,
  onSaved,
}: {
  open: boolean;
  profile: Profile;
  onClose: () => void;
  onSaved: (username: string) => void;
}) {
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile.avatarUrl);
  const [busy, setBusy] = useState<"save" | "avatar" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy("save");
    setError(null);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, bio, avatarUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Kaydedilemedi");
      onSaved(d.user.username ?? username);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kaydedilemedi");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      eyebrow="ST Sosyal"
      title="Profili düzenle"
      footer={
        <div className="flex justify-end gap-2 pb-3 sm:pb-0">
          <button type="button" onClick={onClose} className="btn btn-ghost">
            Vazgeç
          </button>
          <button
            type="submit"
            form="edit-profile"
            disabled={busy !== null}
            className="btn btn-white"
          >
            {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : null}
            Kaydet
          </button>
        </div>
      }
    >
      <form id="edit-profile" onSubmit={save} className="space-y-4">
        <div className="flex items-center gap-4">
          <Avatar name={name || profile.name} src={avatarUrl} size={64} />
          <div className="flex flex-wrap gap-2">
            <label className="btn btn-ghost btn-sm cursor-pointer">
              {busy === "avatar" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Camera size={14} />
              )}
              Fotoğraf seç
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setBusy("avatar");
                  void uploadImage(file, "avatars")
                    .then(setAvatarUrl)
                    .catch((err) => setError(err instanceof Error ? err.message : "Yükleme başarısız"))
                    .finally(() => setBusy(null));
                }}
              />
            </label>
            {avatarUrl ? (
              <button type="button" onClick={() => setAvatarUrl(null)} className="btn btn-quiet btn-sm">
                Kaldır
              </button>
            ) : null}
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
          />
        </label>
        <label className="block">
          <span className="field-label">Kullanıcı adı</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
            minLength={3}
            maxLength={24}
            required
            className="field mono"
          />
        </label>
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
        {error ? <p className="notice notice-error">{error}</p> : null}
      </form>
    </Sheet>
  );
}
