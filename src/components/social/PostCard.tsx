"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Building2,
  Flag,
  Heart,
  Link2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Share2,
  ShieldOff,
  Trash2,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { sharePostLink, socialApi } from "@/lib/social-client";
import { timeAgo } from "@/lib/time";
import { ReportDialog, type ReportRequest } from "./ReportDialog";
import { SharedRouteCard } from "./RouteShare";
import type { PostItem } from "./types";

type Props = {
  post: PostItem;
  viewerId: string | null;
  onLike: (post: PostItem) => void;
  onComments: (post: PostItem) => void;
  onDeleted: (postId: string) => void;
  onTag?: (query: string) => void;
  /** Kaydetme durumu değişti (kaydedilenler listesi vb. için) */
  onSavedChange?: (postId: string, saved: boolean) => void;
  /** Gönderi sahibi engellendi: akıştan kaldır */
  onBlocked?: (userId: string) => void;
  onRequireAuth?: () => void;
};

export function PostCard({
  post,
  viewerId,
  onLike,
  onComments,
  onDeleted,
  onTag,
  onSavedChange,
  onBlocked,
  onRequireAuth,
}: Props) {
  const [deleting, setDeleting] = useState(false);
  const [saved, setSaved] = useState(Boolean(post.savedByMe));
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState<ReportRequest | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const mine = viewerId === post.user.id;

  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  async function remove() {
    setMenu(false);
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

  async function toggleSave() {
    if (!viewerId) return onRequireAuth?.();
    const next = !saved;
    setSaved(next);
    try {
      const r = await socialApi.toggleSave(post.id);
      setSaved(r.saved);
      onSavedChange?.(post.id, r.saved);
      setToast(r.saved ? "Kaydedildi" : "Kaydedilenlerden çıkarıldı");
    } catch (e) {
      setSaved(!next);
      setToast(e instanceof Error ? e.message : "Kaydedilemedi");
    }
  }

  async function share() {
    setMenu(false);
    try {
      const r = await sharePostLink(post.id, post.text);
      if (r === "copied") setToast("Bağlantı kopyalandı");
    } catch {
      setToast("Paylaşılamadı");
    }
  }

  async function copyLink() {
    setMenu(false);
    await navigator.clipboard.writeText(`${window.location.origin}/sosyal/p/${post.id}`).catch(() => undefined);
    setToast("Bağlantı kopyalandı");
  }

  async function block() {
    setMenu(false);
    if (!viewerId) return onRequireAuth?.();
    if (!window.confirm(`@${post.user.username} engellensin mi? Birbirinizin içeriklerini göremezsiniz ve takip kaldırılır.`)) return;
    try {
      await socialApi.setBlocked(post.user.id, true);
      onBlocked?.(post.user.id);
    } catch (e) {
      setToast(e instanceof Error ? e.message : "Engellenemedi");
    }
  }

  const stations = post.stations ?? [];
  const brands = post.brands ?? [];

  return (
    <article className="panel relative overflow-hidden">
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
          <Link href={`/sosyal/p/${post.id}`} className="block truncate text-xs text-[var(--faint)] hover:underline">
            @{post.user.username} · {timeAgo(post.createdAt)}
          </Link>
        </div>
        {post.club ? (
          <button
            type="button"
            onClick={() => onTag?.(`club=${encodeURIComponent(post.club!.key)}`)}
            className="badge badge-blue max-w-[10rem] truncate"
            title={`${post.club.name} kulübü`}
          >
            {post.club.name}
          </button>
        ) : null}
        {post.topics[0] && (
          <button
            type="button"
            onClick={() => onTag?.(`topic=${encodeURIComponent(post.topics[0].slug)}`)}
            className="badge badge-pink"
          >
            {post.topics[0].name}
          </button>
        )}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            disabled={deleting}
            className="btn btn-quiet btn-sm btn-icon text-[var(--faint)]"
            aria-label="Gönderi seçenekleri"
            aria-expanded={menu}
          >
            <MoreHorizontal size={17} />
          </button>
          {menu ? (
            <div className="absolute right-0 top-9 z-20 w-56 overflow-hidden rounded-[12px] border border-[var(--line)] bg-[var(--surface)] py-1 shadow-xl">
              <MenuItem icon={<Share2 size={15} />} label="Paylaş" onClick={() => void share()} />
              <MenuItem icon={<Link2 size={15} />} label="Bağlantıyı kopyala" onClick={() => void copyLink()} />
              {mine ? (
                <MenuItem danger icon={<Trash2 size={15} />} label="Gönderiyi sil" onClick={() => void remove()} />
              ) : (
                <>
                  <MenuItem
                    icon={<Flag size={15} />}
                    label="Şikayet et"
                    onClick={() => {
                      setMenu(false);
                      if (!viewerId) return onRequireAuth?.();
                      setReport({
                        targetType: "post",
                        targetId: post.id,
                        user: { id: post.user.id, username: post.user.username },
                      });
                    }}
                  />
                  <MenuItem danger icon={<ShieldOff size={15} />} label={`@${post.user.username} engelle`} onClick={() => void block()} />
                </>
              )}
            </div>
          ) : null}
        </div>
      </div>
      {post.text && (
        <p className="whitespace-pre-wrap break-words px-4 pt-3 text-[15px] leading-relaxed text-[var(--ink)]">
          {post.text}
        </p>
      )}
      {stations.length || brands.length ? (
        <div className="flex flex-wrap gap-1.5 px-4 pt-3">
          {stations.map((s) => (
            <span key={s.id} className="inline-flex max-w-full items-center overflow-hidden rounded-full border border-[var(--line)] text-xs">
              <Link
                href={`/map?station=${s.id}`}
                className="inline-flex min-w-0 items-center gap-1 py-1 pl-2.5 pr-1.5 font-semibold hover:bg-[var(--surface-hover)]"
                title="Haritada aç"
              >
                <MapPin size={12} className="shrink-0 text-[var(--pink)]" />
                <span className="truncate">{s.name}</span>
              </Link>
              <button
                type="button"
                onClick={() => onTag?.(`station=${s.id}`)}
                className="border-l border-[var(--line)] px-2 py-1 text-[var(--faint)] hover:bg-[var(--surface-hover)]"
                title="Bu istasyonla ilgili gönderiler"
              >
                #
              </button>
            </span>
          ))}
          {brands.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => onTag?.(`brand=${b.id}`)}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--line)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--surface-hover)]"
            >
              <Building2 size={12} className="text-[var(--pink)]" />
              {b.name}
            </button>
          ))}
        </div>
      ) : null}
      {post.route ? (
        <SharedRouteCard
          postId={post.id}
          route={post.route}
          mine={mine}
          loggedIn={Boolean(viewerId)}
          onRequireAuth={onRequireAuth}
        />
      ) : null}
      {post.imageUrl ? (
        <div className="px-4 pt-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.imageUrl}
            alt=""
            loading="lazy"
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
        <button type="button" onClick={() => void share()} className="btn btn-sm btn-quiet btn-icon" aria-label="Paylaş">
          <Share2 size={16} />
        </button>
        <button
          type="button"
          onClick={() => void toggleSave()}
          className={`btn btn-sm btn-quiet btn-icon ${saved ? "!text-[var(--ink)]" : ""}`}
          aria-pressed={saved}
          aria-label={saved ? "Kaydedilenlerden çıkar" : "Kaydet"}
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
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
      {toast ? (
        <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[var(--ink)] px-3 py-1.5 text-xs font-semibold text-[var(--bg)] shadow-lg">
          {toast}
        </p>
      ) : null}
      <ReportDialog request={report} onClose={() => setReport(null)} onBlocked={onBlocked} />
    </article>
  );
}

function MenuItem({
  icon,
  label,
  onClick,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm hover:bg-[var(--surface-hover)] ${
        danger ? "text-[var(--bad)]" : ""
      }`}
    >
      {icon}
      <span className="truncate">{label}</span>
    </button>
  );
}
