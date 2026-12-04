"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PlatformHeader } from "@/components/PlatformHeader";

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
    <div className="min-h-dvh">
      <PlatformHeader />
      <main className="mx-auto max-w-3xl px-4 py-10">
        <Link href="/sosyal" className="text-sm font-semibold text-[var(--accent)]">
          ← ST Sosyal
        </Link>
        {error ? (
          <p className="mt-6 text-[var(--danger)]">{error}</p>
        ) : profile ? (
          <>
            <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-3xl font-extrabold">
                  {profile.name}
                </h1>
                <p className="text-[var(--muted)]">@{profile.username}</p>
                {profile.bio ? (
                  <p className="mt-3 text-sm">{profile.bio}</p>
                ) : null}
                <p className="mt-4 text-sm text-[var(--muted)]">
                  {profile.postsCount} gönderi · {profile.followersCount} takipçi ·{" "}
                  {profile.followingCount} takip
                </p>
              </div>
              {!profile.isMe ? (
                <button
                  type="button"
                  onClick={() => void toggleFollow()}
                  className="rounded-2xl bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
                >
                  {profile.following ? "Takipten çık" : "Takip et"}
                </button>
              ) : null}
            </div>
            <div className="mt-8 space-y-4">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-[1.25rem] border border-[var(--line)] bg-white p-4"
                >
                  <p className="whitespace-pre-wrap text-sm">{post.text}</p>
                  {post.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="mt-3 max-h-80 w-full rounded-xl object-cover"
                    />
                  ) : null}
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    ♥ {post.likeCount}
                  </p>
                </article>
              ))}
            </div>
          </>
        ) : (
          <p className="mt-6 text-sm text-[var(--muted)]">Yükleniyor…</p>
        )}
      </main>
    </div>
  );
}
