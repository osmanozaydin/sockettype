"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Clock,
  Flag,
  Grid3x3,
  Lock,
  MoreHorizontal,
  Pencil,
  Send,
  Settings,
  ShieldOff,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { FollowListSheet, type FollowListType } from "@/components/social/FollowListSheet";
import { ReportDialog, type ReportRequest } from "@/components/social/ReportDialog";
import { socialApi } from "@/lib/social-client";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import { Avatar } from "@/components/ui/Avatar";
import { SettingsPanel, type SettingsTab } from "@/components/SettingsPanel";
import type { AuthUser } from "@/lib/types";
import { CommentsSheet } from "@/components/social/CommentsSheet";
import { PostCard } from "@/components/social/PostCard";
import type { PostItem } from "@/components/social/types";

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
  /** Gizli hesaba gönderilmiş, onay bekleyen takip isteği */
  requested?: boolean;
  blockedByMe?: boolean;
  isPrivate?: boolean;
  /** Gizli hesap ve takipçisi değilim: içerik kapalı */
  locked?: boolean;
};

async function fetchProfile(username: string) {
  const [res, me] = await Promise.all([
    fetch(`/api/social/profile/${encodeURIComponent(username)}`),
    fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null })),
  ]);
  const data = await res.json().catch(() => ({}));
  return {
    viewerId: (me.user?.id ?? null) as string | null,
    viewer: (me.user ?? null) as AuthUser | null,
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
  const [viewer, setViewer] = useState<AuthUser | null>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);
  const [followList, setFollowList] = useState<FollowListType | null>(null);
  const [view, setView] = useState<"posts" | "saved">("posts");
  const [saved, setSaved] = useState<PostItem[] | null>(null);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState<ReportRequest | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  useEffect(() => {
    if (view !== "saved" || saved !== null) return;
    let cancelled = false;
    fetch("/api/social/posts?mode=saved")
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setSaved(d.posts ?? []);
      })
      .catch(() => {
        if (!cancelled) setSaved([]);
      });
    return () => {
      cancelled = true;
    };
  }, [view, saved]);

  async function setBlocked(block: boolean) {
    if (!profile) return;
    setMenu(false);
    if (!viewerId) return setAuthOpen(true);
    if (
      block &&
      !window.confirm(
        `@${profile.username} engellensin mi? Birbirinizin gönderilerini, hikayelerini ve mesajlarını göremezsiniz; karşılıklı takip kaldırılır.`,
      )
    )
      return;
    try {
      await socialApi.setBlocked(profile.id, block);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İşlem başarısız");
    }
  }

  const apply = useCallback((r: Awaited<ReturnType<typeof fetchProfile>>) => {
    setViewerId(r.viewerId);
    setViewer(r.viewer);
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
    if (
      profile.following &&
      profile.isPrivate &&
      !window.confirm("Takipten çıkarsan gönderilerini görmek için yeniden istek göndermen gerekir. Devam edilsin mi?")
    ) {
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
              requested: Boolean(d.requested),
              followersCount: p.followersCount + (d.following === p.following ? 0 : d.following ? 1 : -1),
              // Takipten çıkınca gizli profil yeniden kilitlenir
              ...(p.isPrivate && !d.following ? { locked: true } : {}),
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
    const upd = (list: PostItem[]) =>
      list.map((p) => (p.id === post.id ? { ...p, likedByMe: d.liked, likeCount: d.likeCount } : p));
    setPosts(upd);
    setSaved((prev) => (prev ? upd(prev) : prev));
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
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSettingsTab("profile")}
                        className="btn btn-ghost btn-sm"
                      >
                        <Pencil size={14} />
                        Profili düzenle
                      </button>
                      <button
                        type="button"
                        onClick={() => setSettingsTab("vehicles")}
                        className="btn btn-ghost btn-sm btn-icon"
                        aria-label="Ayarlar"
                        title="Ayarlar"
                      >
                        <Settings size={15} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      {profile.blockedByMe ? (
                        <button type="button" onClick={() => void setBlocked(false)} className="btn btn-ghost btn-sm">
                          Engeli kaldır
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={followBusy}
                            onClick={() => void toggleFollow()}
                            className={`btn btn-sm ${profile.following || profile.requested ? "btn-ghost" : "btn-social"}`}
                            title={profile.requested ? "İsteği geri çek" : undefined}
                          >
                            {profile.following ? (
                              <UserCheck size={15} />
                            ) : profile.requested ? (
                              <Clock size={15} />
                            ) : (
                              <UserPlus size={15} />
                            )}
                            {profile.following ? "Takiptesin" : profile.requested ? "İstek gönderildi" : "Takip et"}
                          </button>
                          <Link
                            href={viewerId ? `/sosyal/mesajlar?to=${profile.id}` : "#"}
                            onClick={(e) => {
                              if (!viewerId) {
                                e.preventDefault();
                                setAuthOpen(true);
                              }
                            }}
                            className="btn btn-ghost btn-sm"
                          >
                            <Send size={14} />
                            Mesaj
                          </Link>
                        </>
                      )}
                      <div ref={menuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setMenu((m) => !m)}
                          className="btn btn-ghost btn-sm btn-icon"
                          aria-label="Diğer seçenekler"
                        >
                          <MoreHorizontal size={16} />
                        </button>
                        {menu ? (
                          <div className="absolute right-0 top-10 z-20 w-56 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] py-1 shadow-xl">
                            <button
                              type="button"
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-[var(--surface-hover)]"
                              onClick={() => {
                                setMenu(false);
                                if (!viewerId) return setAuthOpen(true);
                                setReport({
                                  targetType: "user",
                                  targetId: profile.id,
                                  user: profile.blockedByMe ? undefined : { id: profile.id, username: profile.username },
                                });
                              }}
                            >
                              <Flag size={15} />
                              Hesabı şikayet et
                            </button>
                            <button
                              type="button"
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-[var(--bad)] hover:bg-[var(--surface-hover)]"
                              onClick={() => void setBlocked(!profile.blockedByMe)}
                            >
                              <ShieldOff size={15} />
                              {profile.blockedByMe ? "Engeli kaldır" : "Engelle"}
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )}
                </div>
                <h1 className="font-display mt-4 flex items-center gap-2 text-[26px] leading-tight">
                  {profile.name}
                  {profile.isPrivate ? (
                    <Lock size={17} className="text-[var(--muted)]" aria-label="Gizli hesap" />
                  ) : null}
                </h1>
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
                ).map(([k, v]) => {
                  const list: FollowListType | null =
                    k === "Takipçi" ? "followers" : k === "Takip" ? "following" : null;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={!list || profile.blockedByMe || profile.locked}
                      onClick={() => list && setFollowList(list)}
                      className="border-r border-[var(--line)] py-3 text-center transition last:border-r-0 enabled:hover:bg-[var(--surface-hover)]"
                    >
                      <p className="num text-[18px] font-semibold tracking-tight">{v}</p>
                      <p className="eyebrow mt-0.5">{k}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {error ? <p className="notice notice-error mt-4">{error}</p> : null}

            {profile.blockedByMe ? (
              <p className="panel mt-5 px-6 py-10 text-center text-sm text-[var(--muted)]">
                Bu hesabı engelledin. Gönderilerini görmek için engeli kaldır.
              </p>
            ) : profile.locked ? (
              <div className="panel mt-5 flex flex-col items-center px-6 py-10 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full border border-[var(--line-2)] text-[var(--ink-2)]">
                  <Lock size={20} />
                </span>
                <p className="mt-3 font-semibold">Bu hesap gizli</p>
                <p className="mt-1 max-w-xs text-sm text-[var(--muted)]">
                  {profile.requested
                    ? "Takip isteğin onay bekliyor. Onaylanınca gönderilerini görebilirsin."
                    : "Gönderilerini görmek için takip isteği gönder."}
                </p>
              </div>
            ) : null}

            {profile.isMe ? (
              <div className="mt-5 flex gap-1 rounded-[12px] border border-[var(--line)] bg-[var(--surface)] p-1">
                {(
                  [
                    ["posts", "Gönderilerim", <Grid3x3 key="g" size={15} />],
                    ["saved", "Kaydedilenler", <Bookmark key="b" size={15} />],
                  ] as const
                ).map(([id, label, icon]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setView(id)}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-[9px] py-2 text-sm font-semibold transition ${
                      view === id ? "bg-[var(--ink)] text-[var(--bg)]" : "text-[var(--muted)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {profile.isMe && view === "saved" ? (
              <div className="mt-4 space-y-3">
                {saved === null ? (
                  <div className="skeleton h-40 rounded-[14px]" />
                ) : saved.length === 0 ? (
                  <p className="panel px-6 py-12 text-center text-sm text-[var(--muted)]">
                    Kaydettiğin gönderiler burada görünür. Sadece sen görebilirsin.
                  </p>
                ) : (
                  saved.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      viewerId={viewerId}
                      onLike={(p) => void toggleLike(p)}
                      onComments={(p) => setCommentsFor(p.id)}
                      onDeleted={(id) => setSaved((prev) => (prev ?? []).filter((p) => p.id !== id))}
                      onSavedChange={(id, isSaved) => {
                        if (!isSaved) setSaved((prev) => (prev ?? []).filter((p) => p.id !== id));
                      }}
                      onBlocked={(uid) => setSaved((prev) => (prev ?? []).filter((p) => p.user.id !== uid))}
                      onTag={(q) => router.push(`/sosyal?${q}`)}
                    />
                  ))
                )}
              </div>
            ) : null}

            <div className={`mt-5 space-y-3 ${profile.isMe && view === "saved" ? "hidden" : ""}`}>
              {posts.length === 0 && !profile.blockedByMe && !profile.locked && (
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
                  onBlocked={() => void load()}
                  onRequireAuth={() => setAuthOpen(true)}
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

      {profile?.isMe && viewer && settingsTab ? (
        <SettingsPanel
          open
          user={viewer}
          initialTab={settingsTab}
          onClose={() => setSettingsTab(null)}
          onUserUpdated={(next) => {
            setViewer(next);
            if (next.username && next.username !== params.username) {
              router.replace(`/sosyal/u/${next.username}`);
            } else {
              void load();
            }
          }}
        />
      ) : null}

      {profile ? (
        <FollowListSheet
          username={profile.username}
          type={followList}
          onClose={() => setFollowList(null)}
          onTypeChange={setFollowList}
          viewerId={viewerId}
          onRequireAuth={() => setAuthOpen(true)}
          onFollowChange={() => void load()}
        />
      ) : null}

      <ReportDialog request={report} onClose={() => setReport(null)} onBlocked={() => void load()} />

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

