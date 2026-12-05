"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Bookmark } from "lucide-react";
import { PlatformHeader } from "@/components/PlatformHeader";
import { CommentsSheet } from "@/components/social/CommentsSheet";
import { PostCard } from "@/components/social/PostCard";
import type { PostItem } from "@/components/social/types";

export default function SavedPostsPage() {
  const router = useRouter();
  const [posts, setPosts] = useState<PostItem[] | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null })),
      fetch("/api/social/posts?mode=saved").then((r) => r.json()).catch(() => ({ posts: [] })),
    ]).then(([me, d]) => {
      if (cancelled) return;
      if (!me.user) setSignedOut(true);
      setViewerId(me.user?.id ?? null);
      setPosts(d.posts ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function like(post: PostItem) {
    const res = await fetch(`/api/social/posts/${post.id}/like`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (res.ok) {
      setPosts((prev) =>
        (prev ?? []).map((p) => (p.id === post.id ? { ...p, likedByMe: d.liked, likeCount: d.likeCount } : p)),
      );
    }
  }

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 md:pt-8">
        <Link href="/sosyal" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          ST Sosyal
        </Link>
        <h1 className="font-display mt-5 flex items-center gap-2 text-[28px]">
          <Bookmark size={22} /> Kaydedilenler
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">Kaydettiğin gönderileri yalnızca sen görebilirsin.</p>
        <div className="mt-5 space-y-3">
          {signedOut ? (
            <p className="panel px-6 py-12 text-center text-sm text-[var(--muted)]">Kaydedilenleri görmek için giriş yap.</p>
          ) : posts === null ? (
            <div className="skeleton h-48 rounded-[14px]" />
          ) : posts.length === 0 ? (
            <p className="panel px-6 py-12 text-center text-sm text-[var(--muted)]">
              Henüz bir şey kaydetmedin. Gönderilerdeki yer imi simgesine dokun.
            </p>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                viewerId={viewerId}
                onLike={(p) => void like(p)}
                onComments={(p) => setCommentsFor(p.id)}
                onDeleted={(id) => setPosts((prev) => (prev ?? []).filter((p) => p.id !== id))}
                onSavedChange={(id, saved) => {
                  if (!saved) setPosts((prev) => (prev ?? []).filter((p) => p.id !== id));
                }}
                onBlocked={(uid) => setPosts((prev) => (prev ?? []).filter((p) => p.user.id !== uid))}
                onTag={(q) => router.push(`/sosyal?${q}`)}
              />
            ))
          )}
        </div>
      </main>
      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(viewerId)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => setCommentsFor(null)}
        onCountChange={(id, count) =>
          setPosts((prev) => (prev ?? []).map((p) => (p.id === id ? { ...p, commentCount: count } : p)))
        }
      />
    </div>
  );
}
