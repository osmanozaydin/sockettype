"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import {
  ChevronDown,
  Flame,
  Hash,
  Heart,
  ImagePlus,
  Map as MapIcon,
  MessageCircle,
  Plus,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented } from "@/components/ui/Sheet";
import { timeAgo } from "@/lib/time";
import type { AuthUser } from "@/lib/types";

type PostItem = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  hashtags: string[];
  topics: Array<{ id: string; name: string; slug: string }>;
  user: {
    id: string;
    name: string;
    username: string;
    avatarUrl: string | null;
  };
};

type StoryGroup = {
  user: { id: string; name: string; username: string; avatarUrl: string | null };
  stories: Array<{ id: string; imageUrl: string; text: string | null }>;
};

type Discover = {
  hashtags: Array<{ tag: string; count: number }>;
  topics: Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    postCount: number;
  }>;
  trending: Array<{
    id: string;
    text: string;
    likeCount: number;
    user: { username: string };
  }>;
};

async function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("okunamadı"));
    reader.readAsDataURL(file);
  });
}

export default function SosyalPage() {
  const [tab, setTab] = useState<"feed" | "discover" | "topics">("feed");
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [discover, setDiscover] = useState<Discover | null>(null);
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [topicId, setTopicId] = useState("");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [viewerStory, setViewerStory] = useState<StoryGroup | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const [me, feed, storyData, disc] = await Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/social/posts?mode=feed").then((r) => r.json()),
      fetch("/api/social/stories").then((r) => r.json()),
      fetch("/api/social/discover").then((r) => r.json()),
    ]);
    setUser(me.user ?? null);
    setPosts(feed.posts ?? []);
    setStories(storyData.groups ?? []);
    setDiscover(disc);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function upload(file: File, folder: "social" | "stories") {
    const dataUrl = await fileToDataUrl(file);
    const res = await fetch("/api/upload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl, folder }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? "Yükleme başarısız");
    return data.url as string;
  }

  async function createPost(e: FormEvent) {
    e.preventDefault();
    if (!user) {
      setAuthOpen(true);
      return;
    }
    setMessage(null);
    const res = await fetch("/api/social/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        imageUrl,
        topicIds: topicId ? [topicId] : [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Paylaşılamadı");
      return;
    }
    setText("");
    setImageUrl("");
    setTopicId("");
    await refresh();
  }

  async function toggleLike(postId: string) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    const res = await fetch(`/api/social/posts/${postId}/like`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likedByMe: data.liked, likeCount: data.likeCount }
          : p,
      ),
    );
  }

  async function createStory(file: File | null) {
    if (!file) return;
    if (!user) {
      setAuthOpen(true);
      return;
    }
    try {
      const url = await upload(file, "stories");
      await fetch("/api/social/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: url }),
      });
      await refresh();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Hikaye başarısız");
    }
  }

  function filterBy(query: string) {
    setTab("feed");
    void fetch(`/api/social/posts?${query}`)
      .then((r) => r.json())
      .then((d) => setPosts(d.posts ?? []));
  }

  const me = user ? (user.username ?? user.id) : null;

  return (
    <div className="relative min-h-dvh dock-clear">
      <div className="ambient ambient-social" />
      <PlatformHeader
        mobileAction={
          !user ? (
            <button type="button" onClick={() => setAuthOpen(true)} className="btn btn-social btn-sm">
              Giriş
            </button>
          ) : (
            <Link href={`/sosyal/u/${me}`} aria-label="Profilim">
              <Avatar name={user.name} size={36} />
            </Link>
          )
        }
      />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 pt-6 md:px-6 md:pt-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <p className="eyebrow">Topluluk</p>
              <h1 className="font-display mt-2 text-[40px] font-extrabold leading-none md:text-[56px]">
                ST <span className="text-grad-social">Sosyal</span>
              </h1>
            </div>
          </div>

          {/* Hikayeler */}
          <div className="no-scrollbar -mx-4 mt-6 flex gap-3.5 overflow-x-auto px-5 pb-2 md:mx-0 md:px-1">
            <label className="flex w-[68px] shrink-0 cursor-pointer flex-col items-center gap-1.5">
              <span className="relative grid h-[64px] w-[64px] place-items-center rounded-full border-2 border-dashed border-[var(--line-strong)] bg-white/[0.03] transition hover:border-[#ff8fb4]">
                {user ? <Avatar name={user.name} size={52} /> : null}
                <span
                  className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-[var(--bg)] text-[#1c0610]"
                  style={{ background: "var(--grad-social)" }}
                >
                  <Plus size={14} strokeWidth={3} />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--muted)]">Hikayen</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void createStory(e.target.files?.[0] ?? null)}
              />
            </label>
            {stories.map((group) => (
              <button
                key={group.user.id}
                type="button"
                onClick={() => setViewerStory(group)}
                className="flex w-[68px] shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className="h-[64px] w-[64px] rounded-full p-[2.5px]"
                  style={{ background: "var(--grad-social)" }}
                >
                  <span className="block h-full w-full overflow-hidden rounded-full border-[3px] border-[var(--bg)] bg-[var(--surface-2)]">
                    {group.user.avatarUrl || group.stories[0]?.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={group.user.avatarUrl || group.stories[0].imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </span>
                </span>
                <span className="w-full truncate text-center text-[11px] font-medium text-[var(--ink-2)]">
                  {group.user.username}
                </span>
              </button>
            ))}
          </div>

          <Segmented
            className="mt-4"
            value={tab}
            onChange={setTab}
            items={[
              { id: "feed", label: "Akış" },
              { id: "discover", label: "Keşfet" },
              { id: "topics", label: "Konular" },
            ]}
          />

          {tab === "feed" ? (
            <>
              <form onSubmit={createPost} className="panel mt-5 p-4">
                <div className="flex gap-3">
                  {user ? (
                    <Avatar name={user.name} size={40} />
                  ) : (
                    <span className="h-10 w-10 shrink-0 rounded-full bg-white/[0.06]" />
                  )}
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onFocus={() => {
                      if (!user) setAuthOpen(true);
                    }}
                    placeholder="Yolda neler oluyor? #hashtag ekleyebilirsin"
                    rows={2}
                    className="min-h-[48px] flex-1 resize-none bg-transparent pt-2.5 text-[15px] leading-relaxed outline-none placeholder:text-[var(--faint)]"
                  />
                </div>
                {imageUrl ? (
                  <div className="relative ml-[52px] mt-3 w-fit">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt=""
                      className="max-h-56 rounded-2xl border border-[var(--line)] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
                      aria-label="Görseli kaldır"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : null}
                <div className="mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3 sm:ml-[52px]">
                  <label
                    className="btn btn-quiet btn-sm btn-icon cursor-pointer text-[#ff8fb4]"
                    aria-label="Görsel ekle"
                    title="Görsel ekle"
                  >
                    <ImagePlus size={18} />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        void upload(file, "social")
                          .then(setImageUrl)
                          .catch((err) =>
                            setMessage(err instanceof Error ? err.message : "Hata"),
                          );
                      }}
                    />
                  </label>
                  <label className="chip relative min-w-0 cursor-pointer pr-8">
                    <Hash size={13} />
                    <span className="truncate">
                      {(discover?.topics ?? []).find((t) => t.id === topicId)?.name ?? "Konu"}
                    </span>
                    <ChevronDown size={13} className="absolute right-3" />
                    <select
                      value={topicId}
                      onChange={(e) => setTopicId(e.target.value)}
                      className="absolute inset-0 cursor-pointer opacity-0"
                      aria-label="Konu seç"
                    >
                      <option value="">Konu seç (opsiyonel)</option>
                      {(discover?.topics ?? []).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="submit"
                    disabled={!text.trim() && !imageUrl}
                    className="btn btn-social btn-sm ml-auto"
                  >
                    <Send size={14} strokeWidth={2.4} />
                    Paylaş
                  </button>
                </div>
                {message ? <p className="notice notice-error mt-3">{message}</p> : null}
              </form>

              <div className="mt-4 space-y-3">
                {posts.length === 0 && (
                  <div className="panel flex flex-col items-center px-6 py-14 text-center">
                    <Sparkles size={26} className="text-[#ff8fb4]" />
                    <p className="mt-3 font-semibold">Akış şimdilik sessiz</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">İlk paylaşımı sen yap.</p>
                  </div>
                )}
                {posts.map((post) => (
                  <article key={post.id} className="panel overflow-hidden">
                    <div className="flex items-center gap-3 px-4 pt-4">
                      <Link href={`/sosyal/u/${post.user.username}`} className="shrink-0">
                        <Avatar name={post.user.name} src={post.user.avatarUrl} size={40} />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/sosyal/u/${post.user.username}`}
                          className="block truncate text-[14.5px] font-semibold hover:underline"
                        >
                          {post.user.name}
                        </Link>
                        <p className="truncate text-xs text-[var(--muted)]">
                          @{post.user.username} · {timeAgo(post.createdAt)}
                        </p>
                      </div>
                      {post.topics[0] && (
                        <span className="badge badge-pink hidden sm:inline-flex">
                          {post.topics[0].name}
                        </span>
                      )}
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
                          className="max-h-[520px] w-full rounded-[18px] border border-[var(--line)] object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="flex flex-wrap items-center gap-2 px-3 py-3">
                      <button
                        type="button"
                        onClick={() => void toggleLike(post.id)}
                        className={`btn btn-sm btn-quiet gap-1.5 ${
                          post.likedByMe ? "!text-[#ff5c93]" : ""
                        }`}
                        aria-pressed={post.likedByMe}
                      >
                        <Heart size={17} fill={post.likedByMe ? "currentColor" : "none"} />
                        <span className="num">{post.likeCount}</span>
                      </button>
                      <span className="flex items-center gap-1.5 px-2 text-sm text-[var(--muted)]">
                        <MessageCircle size={16} />
                        <span className="num">{post.commentCount}</span>
                      </span>
                      <div className="ml-auto flex flex-wrap gap-1">
                        {post.hashtags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className="rounded-lg px-2 py-1 text-xs font-semibold text-[#ff8fb4] transition hover:bg-[var(--pink-soft)]"
                            onClick={() => filterBy(`hashtag=${encodeURIComponent(tag)}`)}
                          >
                            #{tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : null}

          {tab === "discover" ? (
            <div className="mt-5 space-y-4">
              <div className="panel p-5">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Flame size={17} className="text-[#ff9f5a]" />
                  Gündemdeki etiketler
                </h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(discover?.hashtags ?? []).map((h) => (
                    <button
                      key={h.tag}
                      type="button"
                      className="chip"
                      onClick={() => filterBy(`hashtag=${encodeURIComponent(h.tag)}`)}
                    >
                      <span className="text-[#ff8fb4]">#</span>
                      {h.tag}
                      <span className="num text-[var(--faint)]">{h.count}</span>
                    </button>
                  ))}
                  {(discover?.hashtags ?? []).length === 0 && (
                    <p className="text-sm text-[var(--muted)]">Henüz etiket yok.</p>
                  )}
                </div>
              </div>
              <div className="space-y-2.5">
                {(discover?.trending ?? []).map((item, i) => (
                  <div key={item.id} className="panel flex gap-4 p-4">
                    <span className="num font-display w-6 shrink-0 text-2xl font-bold text-[var(--faint)]">
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[var(--muted)]">
                        @{item.user.username}
                      </p>
                      <p className="mt-1 line-clamp-3 text-[14.5px] leading-relaxed">
                        {item.text}
                      </p>
                      <p className="mt-2 flex items-center gap-1 text-xs text-[#ff8fb4]">
                        <Heart size={12} fill="currentColor" />
                        <span className="num">{item.likeCount}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {tab === "topics" ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(discover?.topics ?? []).map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  className="group panel relative overflow-hidden p-5 text-left transition hover:border-[var(--line-strong)]"
                  onClick={() => filterBy(`topic=${encodeURIComponent(topic.slug)}`)}
                >
                  <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#ff5c93]/15 blur-2xl transition group-hover:bg-[#ff5c93]/25" />
                  <span className="relative grid h-10 w-10 place-items-center rounded-xl bg-[var(--pink-soft)] text-[#ff8fb4]">
                    <Hash size={18} />
                  </span>
                  <p className="font-display relative mt-4 text-xl font-bold">{topic.name}</p>
                  <p className="relative mt-1 line-clamp-2 text-sm text-[var(--muted)]">
                    {topic.description}
                  </p>
                  <p className="num relative mt-4 text-xs text-[var(--faint)]">
                    {topic.postCount} gönderi
                  </p>
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <aside className="hidden space-y-4 lg:block">
          <div className="panel sticky top-28 overflow-hidden p-5">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[#ff5c93]/20 blur-3xl" />
            {user ? (
              <div className="relative">
                <Avatar name={user.name} size={56} />
                <p className="mt-3 text-lg font-semibold">{user.name}</p>
                <p className="text-sm text-[var(--muted)]">@{user.username ?? "profil"}</p>
                <Link href={`/sosyal/u/${me}`} className="btn btn-ghost btn-sm mt-4 w-full">
                  Profilimi gör
                </Link>
              </div>
            ) : (
              <div className="relative">
                <p className="font-display text-2xl font-bold leading-tight">
                  Topluluğa katıl
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Paylaş, takip et, 24 saatlik hikayeler at.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="btn btn-social mt-5 w-full"
                >
                  Giriş yap
                </button>
              </div>
            )}

            {(discover?.hashtags ?? []).length > 0 && (
              <div className="relative mt-6 border-t border-[var(--line)] pt-5">
                <p className="eyebrow">Trend</p>
                <div className="mt-3 space-y-1">
                  {(discover?.hashtags ?? []).slice(0, 5).map((h) => (
                    <button
                      key={h.tag}
                      type="button"
                      onClick={() => filterBy(`hashtag=${encodeURIComponent(h.tag)}`)}
                      className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-sm transition hover:bg-white/[0.04]"
                    >
                      <span className="font-medium">#{h.tag}</span>
                      <span className="num text-xs text-[var(--faint)]">{h.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Link href="/map" className="btn btn-quiet btn-sm relative mt-4 w-full">
              <MapIcon size={15} />
              Haritaya dön
            </Link>
          </div>
        </aside>
      </main>

      {viewerStory ? (
        <div
          className="fixed inset-0 z-[2500] flex items-center justify-center bg-black/95 p-0 sm:p-6"
          onClick={() => setViewerStory(null)}
        >
          <div className="relative h-full w-full overflow-hidden sm:h-auto sm:max-w-sm sm:rounded-[28px]">
            <div className="absolute inset-x-3 top-3 z-10 h-[3px] overflow-hidden rounded-full bg-white/25" style={{ top: "max(12px, env(safe-area-inset-top))" }}>
              <div className="h-full w-full rounded-full bg-white" />
            </div>
            <div
              className="absolute inset-x-3 z-10 flex items-center gap-2.5"
              style={{ top: "calc(max(12px, env(safe-area-inset-top)) + 14px)" }}
            >
              <Avatar name={viewerStory.user.name} src={viewerStory.user.avatarUrl} size={32} />
              <span className="text-sm font-semibold text-white">
                {viewerStory.user.username}
              </span>
              <button
                type="button"
                className="ml-auto grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white"
                aria-label="Kapat"
              >
                <X size={16} />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewerStory.stories[0]?.imageUrl}
              alt=""
              className="h-full w-full object-contain sm:max-h-[82dvh] sm:object-cover"
            />
            {viewerStory.stories[0]?.text ? (
              <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-5 pb-8 pt-16 text-[15px] text-white">
                {viewerStory.stories[0].text}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          void refresh();
        }}
      />
    </div>
  );
}
