"use client";

import Link from "next/link";
import { useState } from "react";
import { Heart, MessageCircle, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import type { PostItem } from "./types";

type Props = {
  post: PostItem;
  viewerId: string | null;
  onLike: (post: PostItem) => void;
  onComments: (post: PostItem) => void;
  onDeleted: (postId: string) => void;
  onTag?: (query: string) => void;
};

export function PostCard({ post, viewerId, onLike, onComments, onDeleted, onTag }: Props) {
  const [deleting, setDeleting] = useState(false);
  const mine = viewerId === post.user.id;

  async function remove() {
    if (!window.confirm("Bu gönderi kalıcı olarak silinsin mi?")) return;
    setDeleting(true);
    const res = await fetch(`/api/social/posts/${post.id}`, { method: "DELETE" });
    setDeleting(false);
    if (res.ok) onDeleted(post.id);
    else {
      const d = await res.json().catch(() => ({}));
      window.alert(d.error ?? "Silinemedi");
    }
  }

  return (
    <article className="panel overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-4">
        <Link href={`/sosyal/u/${post.user.username}`} className="shrink-0">
          <Avatar name={post.user.name} src={post.user.avatarUrl} size={38} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link
            href={`/sosyal/u/${post.user.username}`}
            className="block truncate text-[14px] font-semibold hover:underline"
          >
            {post.user.name}
          </Link>
          <p className="truncate text-xs text-[var(--faint)]">
            @{post.user.username} · {timeAgo(post.createdAt)}
          </p>
        </div>
        {post.topics[0] && (
          <button
            type="button"
            onClick={() => onTag?.(`topic=${encodeURIComponent(post.topics[0].slug)}`)}
            className="badge badge-pink"
          >
            {post.topics[0].name}
          </button>
        )}
        {mine ? (
          <button
            type="button"
            onClick={() => void remove()}
            disabled={deleting}
            className="btn btn-quiet btn-sm btn-icon text-[var(--faint)] hover:!text-[var(--bad)]"
            aria-label="Gönderiyi sil"
            title="Sil"
          >
            <Trash2 size={15} />
          </button>
        ) : null}
      </div>
      {post.text && (
        <p className="whitespace-pre-wrap px-4 pt-3 text-[15px] leading-relaxed text-[var(--ink)]">
          {post.text}
        </p>
      )}
      {post.imageUrl ? (
        <div className="px-4 pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.imageUrl}
            alt=""
            className="max-h-[520px] w-full rounded-[14px] border border-[var(--line)] object-cover"
          />
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-1 px-3 py-3">
        <button
          type="button"
          onClick={() => onLike(post)}
          className={`btn btn-sm btn-quiet gap-1.5 ${post.likedByMe ? "!text-[var(--pink)]" : ""}`}
          aria-pressed={post.likedByMe}
          aria-label="Beğen"
        >
          <Heart size={16} fill={post.likedByMe ? "currentColor" : "none"} />
          <span className="num">{post.likeCount}</span>
        </button>
        <button
          type="button"
          onClick={() => onComments(post)}
          className="btn btn-sm btn-quiet gap-1.5"
          aria-label="Yorumlar"
        >
          <MessageCircle size={16} />
          <span className="num">{post.commentCount}</span>
        </button>
        <div className="ml-auto flex flex-wrap gap-1">
          {post.hashtags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="rounded-[7px] px-2 py-1 text-xs font-semibold text-[var(--pink)] transition hover:bg-[var(--pink-soft)]"
              onClick={() => onTag?.(`hashtag=${encodeURIComponent(tag)}`)}
            >
              #{tag}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}
