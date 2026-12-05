"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { Flag, Send, Trash2 } from "lucide-react";
import { ReportDialog, type ReportRequest } from "./ReportDialog";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar } from "@/components/ui/Avatar";
import { timeAgo } from "@/lib/time";
import type { CommentItem } from "./types";

type Props = {
  postId: string | null;
  canComment: boolean;
  onClose: () => void;
  onRequireAuth: () => void;
  onCountChange: (postId: string, count: number) => void;
};

export function CommentsSheet(props: Props) {
  if (!props.postId) return null;
  return <CommentsPanel key={props.postId} {...props} postId={props.postId} />;
}

function CommentsPanel({
  postId,
  canComment,
  onClose,
  onRequireAuth,
  onCountChange,
}: Props & { postId: string }) {
  const [comments, setComments] = useState<CommentItem[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ReportRequest | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/social/posts/${postId}/comments`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error ?? "Yorumlar yüklenemedi");
        if (!cancelled) setComments(d.comments ?? []);
      })
      .catch((e) => {
        if (!cancelled) {
          setComments([]);
          setError(e instanceof Error ? e.message : "Yorumlar yüklenemedi");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [postId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!postId) return;
    if (!canComment) {
      onRequireAuth();
      return;
    }
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/social/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error ?? "Yorum gönderilemedi");
      setComments((prev) => [...(prev ?? []), d.comment]);
      onCountChange(postId, d.commentCount);
      setText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Yorum gönderilemedi");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!postId) return;
    const res = await fetch(`/api/social/comments/${id}`, { method: "DELETE" });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(d.error ?? "Silinemedi");
      return;
    }
    setComments((prev) => (prev ?? []).filter((c) => c.id !== id));
    onCountChange(postId, d.commentCount);
  }

  return (
    <Sheet
      open
      onClose={onClose}
      eyebrow="ST Sosyal"
      title="Yorumlar"
      footer={
        <form onSubmit={submit} className="flex items-center gap-2 pb-3 sm:pb-0">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => {
              if (!canComment) onRequireAuth();
            }}
            maxLength={500}
            placeholder={canComment ? "Yorum yaz…" : "Yorum için giriş yap"}
            className="field flex-1"
          />
          <button
            type="submit"
            disabled={busy || !text.trim()}
            className="btn btn-social btn-icon"
            aria-label="Gönder"
          >
            <Send size={15} />
          </button>
        </form>
      }
    >
      {error ? <p className="notice notice-error mb-3">{error}</p> : null}
      {comments === null ? (
        <div className="space-y-3">
          <div className="skeleton h-12 rounded-[10px]" />
          <div className="skeleton h-12 rounded-[10px]" />
        </div>
      ) : comments.length === 0 ? (
        <p className="py-10 text-center text-sm text-[var(--muted)]">
          Henüz yorum yok. İlk yorumu sen yaz.
        </p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="group flex gap-3">
              <Link href={`/sosyal/u/${c.user.username}`} className="shrink-0">
                <Avatar name={c.user.name} src={c.user.avatarUrl} size={32} />
              </Link>
              <div className="min-w-0 flex-1">
                <p className="text-[13px]">
                  <Link
                    href={`/sosyal/u/${c.user.username}`}
                    className="font-semibold hover:underline"
                  >
                    {c.user.username}
                  </Link>{" "}
                  <span className="text-[var(--faint)]">· {timeAgo(c.createdAt)}</span>
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-[14px] leading-relaxed">
                  {c.text}
                </p>
              </div>
              {c.canDelete ? (
                <button
                  type="button"
                  onClick={() => void remove(c.id)}
                  className="btn btn-quiet btn-sm btn-icon shrink-0 text-[var(--faint)] hover:!text-[var(--bad)]"
                  aria-label="Yorumu sil"
                >
                  <Trash2 size={14} />
                </button>
              ) : canComment ? (
                <button
                  type="button"
                  onClick={() =>
                    setReport({
                      targetType: "comment",
                      targetId: c.id,
                      user: { id: c.user.id, username: c.user.username },
                    })
                  }
                  className="btn btn-quiet btn-sm btn-icon shrink-0 text-[var(--faint)] opacity-0 transition group-hover:opacity-100 focus:opacity-100 max-sm:opacity-100"
                  aria-label="Yorumu şikayet et"
                  title="Şikayet et"
                >
                  <Flag size={13} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <ReportDialog
        request={report}
        onClose={() => setReport(null)}
        onBlocked={(uid) => setComments((prev) => (prev ?? []).filter((c) => c.user.id !== uid))}
      />
    </Sheet>
  );
}
