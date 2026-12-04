"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PlatformHeader } from "@/components/PlatformHeader";
import { ArrowLeft, Heart, UserCheck, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";

type Profile = {
  id: string;
  name: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isMe: boolean;
  following: boolean;
};

type PostItem = {
  id: string;
  text: string;
  imageUrl: string | null;
  likeCount: number;
  createdAt: string;
};

export default function SocialProfilePage() {
  const params = useParams<{ username: string }>();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch(
      `/api/social/profile/${encodeURIComponent(params.username)}`,
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Profil yok");
      return;
    }
    setProfile(data.profile);
    setPosts(data.posts ?? []);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.username]);

  async function toggleFollow() {
    if (!profile) return;
    const res = await fetch("/api/social/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: profile.id }),
    });
    if (res.ok) await load();
  }

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient ambient-social" />
      <PlatformHeader />
      <main className="mx-auto max-w-3xl px-4 pb-24 pt-6 md:px-6 md:pt-10">
        <Link href="/sosyal" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          ST Sosyal
        </Link>
        {error ? (
          <p className="notice notice-error mt-6">{error}</p>
        ) : profile ? (
          <>
            <div className="panel relative mt-6 overflow-hidden">
              <div className="h-28 md:h-36" style={{ background: "var(--grad-social)", opacity: 0.85 }} />
              <div className="px-5 pb-5 md:px-7 md:pb-7">
                <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
                  <span className="rounded-full border-4 border-[var(--surface)]">
                    <Avatar name={profile.name} src={profile.avatarUrl} size={88} />
                  </span>
                  {!profile.isMe ? (
                    <button
                      type="button"
                      onClick={() => void toggleFollow()}
                      className={`btn ${profile.following ? "btn-ghost" : "btn-social"}`}
                    >
                      {profile.following ? (
                        <>
                          <UserCheck size={16} />
                          Takiptesin
                        </>
                      ) : (
                        <>
                          <UserPlus size={16} />
                          Takip et
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="badge badge-pink">Bu sensin</span>
                  )}
                </div>
                <h1 className="font-display mt-4 text-[30px] font-extrabold leading-tight">
                  {profile.name}
                </h1>
                <p className="text-[var(--muted)]">@{profile.username}</p>
                {profile.bio ? (
                  <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--ink-2)]">
                    {profile.bio}
                  </p>
                ) : null}
                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[
                    ["Gönderi", profile.postsCount],
                    ["Takipçi", profile.followersCount],
                    ["Takip", profile.followingCount],
                  ].map(([k, v]) => (
                    <div key={k} className="panel-2 px-3 py-3 text-center">
                      <p className="num font-display text-2xl font-bold">{v}</p>
                      <p className="text-xs text-[var(--muted)]">{k}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {posts.length === 0 && (
                <p className="panel px-6 py-12 text-center text-sm text-[var(--muted)]">
                  Henüz gönderi yok.
                </p>
              )}
              {posts.map((post) => (
                <article key={post.id} className="panel p-4">
                  <p className="text-xs text-[var(--faint)]">{timeAgo(post.createdAt)}</p>
                  {post.text && (
                    <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed">
                      {post.text}
                    </p>
                  )}
                  {post.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="mt-3 max-h-96 w-full rounded-[18px] border border-[var(--line)] object-cover"
                    />
                  ) : null}
                  <p className="mt-3 flex items-center gap-1.5 text-sm text-[#ff8fb4]">
                    <Heart size={15} fill="currentColor" />
                    <span className="num">{post.likeCount}</span>
                  </p>
                </article>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-6 space-y-3">
            <div className="skeleton h-72 rounded-[22px]" />
            <div className="skeleton h-28 rounded-[22px]" />
          </div>
        )}
      </main>
    </div>
  );
}
