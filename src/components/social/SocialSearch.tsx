"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Hash, SearchX, UserCheck, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented } from "@/components/ui/Sheet";
import { PostCard } from "./PostCard";
import type { PostItem } from "./types";

export type SearchUser = {
  id: string;
  name: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  followersCount: number;
  postsCount: number;
  following: boolean;
  requested?: boolean;
  isMe: boolean;
};

type Results = {
  users: SearchUser[];
  posts: PostItem[];
  hashtags: Array<{ tag: string; count: number }>;
};

type Kind = "all" | "users" | "posts";

/**
 * ST Sosyal arama sonuçları. `query` değiştikçe (300 ms gecikmeyle)
 * /api/social/search'e gider; kişiler, etiketler ve gönderiler listelenir.
 */
export function SocialSearch({
  query,
  viewerId,
  onRequireAuth,
  onComments,
  onTag,
}: {
  query: string;
  viewerId: string | null;
  onRequireAuth: () => void;
  onComments: (post: PostItem) => void;
  onTag: (query: string) => void;
}) {
  const [kind, setKind] = useState<Kind>("all");
  const [results, setResults] = useState<Results | null>(null);
  const [loadedFor, setLoadedFor] = useState("");
  const [error, setError] = useState<string | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (!q) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      fetch(`/api/social/search?q=${encodeURIComponent(q)}`)
        .then(async (r) => {
          const d = await r.json();
          if (!r.ok) throw new Error(d.error ?? "Arama yapılamadı");
          return d as Results;
        })
        .then((d) => {
          if (cancelled) return;
          setResults(d);
          setError(null);
          setLoadedFor(q);
        })
        .catch((e) => {
          if (cancelled) return;
          setError(e instanceof Error ? e.message : "Arama yapılamadı");
          setLoadedFor(q);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [q]);

  const loading = loadedFor !== q;

  async function toggleFollow(u: SearchUser) {
    if (!viewerId) return onRequireAuth();
    const res = await fetch("/api/social/follow", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setError(d.error ?? "Takip işlemi başarısız");
    setResults((prev) =>
      prev
        ? {
            ...prev,
            users: prev.users.map((x) =>
              x.id === u.id
                ? {
                    ...x,
                    following: d.following,
                    requested: Boolean(d.requested),
                    followersCount: x.followersCount + (d.following === x.following ? 0 : d.following ? 1 : -1),
                  }
                : x,
            ),
          }
        : prev,
    );
  }

  async function toggleLike(post: PostItem) {
    if (!viewerId) return onRequireAuth();
    const res = await fetch(`/api/social/posts/${post.id}/like`, { method: "POST" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return;
    setResults((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === post.id ? { ...p, likedByMe: d.liked, likeCount: d.likeCount } : p,
            ),
          }
        : prev,
    );
  }

  if (!q) return null;

  const users = results?.users ?? [];
  const posts = results?.posts ?? [];
  const tags = results?.hashtags ?? [];
  const empty = !loading && !error && !users.length && !posts.length && !tags.length;

  return (
    <div className="mt-4 space-y-4">
      <Segmented
        value={kind}
        onChange={setKind}
        items={[
          { id: "all", label: "Tümü" },
          { id: "users", label: `Kişiler${users.length ? ` · ${users.length}` : ""}` },
          { id: "posts", label: `Gönderiler${posts.length ? ` · ${posts.length}` : ""}` },
        ]}
      />

      {loading ? (
        <div className="space-y-3">
          <div className="skeleton h-16 rounded-[14px]" />
          <div className="skeleton h-16 rounded-[14px]" />
          <div className="skeleton h-40 rounded-[14px]" />
        </div>
      ) : error ? (
        <p className="notice notice-error">{error}</p>
      ) : empty ? (
        <div className="panel flex flex-col items-center px-6 py-12 text-center">
          <span className="tile" style={{ ["--tone" as string]: "var(--c-rose)" }}>
            <SearchX size={16} />
          </span>
          <p className="mt-3 font-semibold">“{q}” için sonuç yok</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Kullanıcı adını @ ile, etiketi # ile aramayı dene.
          </p>
        </div>
      ) : (
        <>
          {kind !== "posts" && users.length > 0 ? (
            <div className="panel overflow-hidden">
              {kind === "all" ? (
                <div className="card-head">
                  <h3>Kişiler</h3>
                </div>
              ) : null}
              {(kind === "all" ? users.slice(0, 5) : users).map((u) => (
                <div key={u.id} className="flow-row items-center">
                  <Link
                    href={`/sosyal/u/${u.username}`}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <Avatar name={u.name} src={u.avatarUrl} size={42} />
                    <span className="min-w-0">
                      <span className="block truncate text-[14.5px] font-semibold">{u.name}</span>
                      <span className="block truncate text-[13px] text-[var(--muted)]">
                        @{u.username} · <span className="num">{u.followersCount}</span> takipçi
                      </span>
                      {u.bio ? (
                        <span className="mt-0.5 line-clamp-1 block text-[12.5px] text-[var(--faint)]">
                          {u.bio}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                  {u.isMe ? (
                    <span className="chip">Sen</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void toggleFollow(u)}
                      className={`btn btn-sm shrink-0 ${u.following || u.requested ? "btn-ghost" : "btn-social"}`}
                    >
                      {u.following ? <UserCheck size={14} /> : <UserPlus size={14} />}
                      {u.following ? "Takiptesin" : u.requested ? "İstek gönderildi" : "Takip et"}
                    </button>
                  )}
                </div>
              ))}
              {kind === "all" && users.length > 5 ? (
                <button
                  type="button"
                  onClick={() => setKind("users")}
                  className="w-full border-t border-[var(--line)] py-3 text-sm font-medium text-[var(--pink)]"
                >
                  Tüm kişileri gör ({users.length})
                </button>
              ) : null}
            </div>
          ) : null}

          {kind === "all" && tags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {tags.map((h) => (
                <button
                  key={h.tag}
                  type="button"
                  className="chip"
                  onClick={() => onTag(`hashtag=${encodeURIComponent(h.tag)}`)}
                >
                  <Hash size={12} className="text-[var(--pink)]" />
                  {h.tag}
                  <span className="num text-[var(--faint)]">{h.count}</span>
                </button>
              ))}
            </div>
          ) : null}

          {kind !== "users" ? (
            posts.length ? (
              <div className="space-y-3">
                {kind === "all" ? <p className="eyebrow px-1">Gönderiler</p> : null}
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    viewerId={viewerId}
                    onLike={(p) => void toggleLike(p)}
                    onComments={onComments}
                    onDeleted={(id) =>
                      setResults((prev) =>
                        prev ? { ...prev, posts: prev.posts.filter((p) => p.id !== id) } : prev,
                      )
                    }
                    onTag={onTag}
                  />
                ))}
              </div>
            ) : kind === "posts" ? (
              <p className="panel px-6 py-10 text-center text-sm text-[var(--muted)]">
                Bu aramada gönderi yok.
              </p>
            ) : null
          ) : users.length === 0 ? (
            <p className="panel px-6 py-10 text-center text-sm text-[var(--muted)]">
              Bu aramada kişi yok.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
