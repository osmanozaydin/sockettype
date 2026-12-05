"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import { CommentsSheet } from "@/components/social/CommentsSheet";
import { PostCard } from "@/components/social/PostCard";
import type { PostItem } from "@/components/social/types";

export function PostDetail({ id }: { id: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const [post, setPost] = useState<PostItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [comments, setComments] = useState(sp.get("yorumlar") === "1");
  const [authOpen, setAuthOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch(`/api/social/posts/${id}`).then(async (r) => ({ ok: r.ok, d: await r.json().catch(() => ({})) })),
      fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null })),
    ]).then(([p, me]) => {
      if (cancelled) return;
      setViewerId(me.user?.id ?? null);
      if (!p.ok) setError(p.d.error ?? "Gönderi bulunamadı");
      else setPost(p.d.post);
    });
    return () => {
      cancelled = true;
    };
  }, [id, reload]);

  async function like(p: PostItem) {
    if (!viewerId) return setAuthOpen(true);
    const res = await fetch(`/api/social/posts/${p.id}/like`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (res.ok) setPost((x) => (x ? { ...x, likedByMe: d.liked, likeCount: d.likeCount } : x));
  }

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader />
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 md:pt-8">
        <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push("/sosyal"))} className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} />
          Geri
        </button>
        <div className="mt-5">
          {error ? (
            <div className="panel px-6 py-12 text-center">
              <p className="font-semibold">{error}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">Gönderi silinmiş ya da erişimin olmayabilir.</p>
              <Link href="/sosyal" className="btn btn-ghost btn-sm mt-4">
                Akışa dön
              </Link>
            </div>
          ) : post ? (
            <>
              <PostCard
                post={post}
                viewerId={viewerId}
                onLike={(p) => void like(p)}
                onComments={() => setComments(true)}
                onDeleted={() => router.push("/sosyal")}
                onTag={(q) => router.push(`/sosyal?${q}`)}
                onBlocked={() => router.push("/sosyal")}
                onRequireAuth={() => setAuthOpen(true)}
              />
              <button type="button" onClick={() => setComments(true)} className="btn btn-ghost mt-3 w-full">
                {post.commentCount ? `${post.commentCount} yorumu gör` : "Yorum yaz"}
              </button>
            </>
          ) : (
            <div className="skeleton h-72 rounded-[14px]" />
          )}
        </div>
      </main>
      <CommentsSheet
        postId={comments && post ? post.id : null}
        canComment={Boolean(viewerId)}
        onClose={() => setComments(false)}
        onRequireAuth={() => {
          setComments(false);
          setAuthOpen(true);
        }}
        onCountChange={(_, count) => setPost((x) => (x ? { ...x, commentCount: count } : x))}
      />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={() => setReload((n) => n + 1)} />
    </div>
  );
}
