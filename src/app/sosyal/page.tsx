"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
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

  return (
    <div className="min-h-dvh bg-[linear-gradient(180deg,#fff7f2_0%,#f3f6fb_35%,#eef2f7_100%)]">
      <PlatformHeader />
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_300px]">
        <section>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C2410C]">
                Uygulama içinde uygulama
              </p>
              <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-extrabold">
                ST Sosyal
              </h1>
            </div>
            {!user ? (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-2xl bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
              >
                Giriş yap
              </button>
            ) : (
              <Link
                href={`/sosyal/u/${user.username ?? user.id}`}
                className="rounded-2xl border border-[var(--line)] bg-white px-4 py-2 text-sm font-bold"
              >
                @{user.username ?? "profil"}
              </Link>
            )}
          </div>

          <div className="mt-6 flex gap-3 overflow-x-auto pb-2">
            <label className="flex w-16 shrink-0 cursor-pointer flex-col items-center gap-1">
              <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-dashed border-[#C2410C] bg-white text-xl font-bold text-[#C2410C]">
                +
              </span>
              <span className="text-[10px] font-semibold">Hikaye</span>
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
                className="flex w-16 shrink-0 flex-col items-center gap-1"
              >
                <span className="h-14 w-14 overflow-hidden rounded-full bg-gradient-to-br from-[#C2410C] to-[#F97316] p-[2px]">
                  <span className="block h-full w-full overflow-hidden rounded-full bg-white">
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
                <span className="truncate text-[10px] font-semibold">
                  {group.user.username}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex gap-2">
            {(
              [
                ["feed", "Akış"],
                ["discover", "Keşfet"],
                ["topics", "Konular"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-full px-4 py-2 text-sm font-bold ${
                  tab === id
                    ? "bg-[#1A2332] text-white"
                    : "bg-white text-[var(--muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "feed" ? (
            <>
              <form
                onSubmit={createPost}
                className="mt-5 space-y-3 rounded-[1.5rem] border border-white/70 bg-white/90 p-4 shadow-sm"
              >
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Ne düşünüyorsun? #hashtag kullanabilirsin"
                  rows={3}
                  className="w-full resize-none rounded-2xl border border-[var(--line)] px-3 py-2 outline-none focus:ring-2 focus:ring-[#C2410C]/30"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      void upload(file, "social")
                        .then(setImageUrl)
                        .catch((err) =>
                          setMessage(
                            err instanceof Error ? err.message : "Hata",
                          ),
                        );
                    }}
                  />
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    className="rounded-xl border border-[var(--line)] px-3 py-2 text-sm"
                  >
                    <option value="">Konu seç (opsiyonel)</option>
                    {(discover?.topics ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="ml-auto rounded-xl bg-[#C2410C] px-4 py-2 text-sm font-bold text-white"
                  >
                    Paylaş
                  </button>
                </div>
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt=""
                    className="max-h-48 rounded-2xl object-cover"
                  />
                ) : null}
                {message ? (
                  <p className="text-sm text-[#C2410C]">{message}</p>
                ) : null}
              </form>

              <div className="mt-5 space-y-4">
                {posts.map((post) => (
                  <article
                    key={post.id}
                    className="overflow-hidden rounded-[1.5rem] border border-white/70 bg-white/95 shadow-sm"
                  >
                    <div className="flex items-center justify-between px-4 pt-4">
                      <Link
                        href={`/sosyal/u/${post.user.username}`}
                        className="font-bold"
                      >
                        @{post.user.username}
                      </Link>
                      <time className="text-xs text-[var(--muted)]">
                        {new Date(post.createdAt).toLocaleString("tr-TR")}
                      </time>
                    </div>
                    <p className="whitespace-pre-wrap px-4 py-3 text-[15px] leading-6">
                      {post.text}
                    </p>
                    {post.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.imageUrl}
                        alt=""
                        className="max-h-[480px] w-full object-cover"
                      />
                    ) : null}
                    <div className="flex items-center gap-3 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void toggleLike(post.id)}
                        className={`text-sm font-bold ${
                          post.likedByMe ? "text-[#C2410C]" : "text-[var(--muted)]"
                        }`}
                      >
                        ♥ {post.likeCount}
                      </button>
                      <div className="flex flex-wrap gap-2">
                        {post.hashtags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className="text-xs font-semibold text-[var(--accent)]"
                            onClick={() => {
                              void fetch(
                                `/api/social/posts?hashtag=${encodeURIComponent(tag)}`,
                              )
                                .then((r) => r.json())
                                .then((d) => setPosts(d.posts ?? []));
                              setTab("feed");
                            }}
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
              <div className="rounded-[1.5rem] bg-white/90 p-4">
                <h2 className="font-bold">Gündem hashtag’ler</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {(discover?.hashtags ?? []).map((h) => (
                    <button
                      key={h.tag}
                      type="button"
                      className="rounded-full bg-[#FFF1EB] px-3 py-1.5 text-sm font-semibold text-[#C2410C]"
                      onClick={() => {
                        setTab("feed");
                        void fetch(
                          `/api/social/posts?hashtag=${encodeURIComponent(h.tag)}`,
                        )
                          .then((r) => r.json())
                          .then((d) => setPosts(d.posts ?? []));
                      }}
                    >
                      #{h.tag} · {h.count}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {(discover?.trending ?? []).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-white/70 bg-white/90 p-4"
                  >
                    <p className="text-xs font-semibold text-[var(--muted)]">
                      @{item.user.username}
                    </p>
                    <p className="mt-1 text-sm">{item.text}</p>
                    <p className="mt-2 text-xs text-[#C2410C]">
                      ♥ {item.likeCount}
                    </p>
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
                  className="rounded-[1.5rem] border border-white/70 bg-white/90 p-4 text-left"
                  onClick={() => {
                    setTab("feed");
                    void fetch(
                      `/api/social/posts?topic=${encodeURIComponent(topic.slug)}`,
                    )
                      .then((r) => r.json())
                      .then((d) => setPosts(d.posts ?? []));
                  }}
                >
                  <p className="font-[family-name:var(--font-display)] text-lg font-bold">
                    {topic.name}
                  </p>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {topic.description}
                  </p>
                  <p className="mt-3 text-xs font-semibold text-[var(--accent)]">
                    {topic.postCount} gönderi
                  </p>
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <aside className="space-y-4">
          <div className="rounded-[1.5rem] bg-[#1A2332] p-5 text-white">
            <p className="text-xs uppercase tracking-[0.18em] text-white/60">
              SocketType
            </p>
            <p className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold">
              Sosyal katman
            </p>
            <p className="mt-2 text-sm text-white/75">
              Takip, beğeni, hashtag, konular, keşfet ve 24 saatlik hikayeler.
            </p>
            <Link
              href="/map"
              className="mt-5 inline-flex rounded-xl bg-white px-3 py-2 text-sm font-bold text-[#1A2332]"
            >
              Haritaya dön
            </Link>
          </div>
        </aside>
      </main>

      {viewerStory ? (
        <div
          className="fixed inset-0 z-[2500] grid place-items-center bg-black/90 p-4"
          onClick={() => setViewerStory(null)}
        >
          <div className="w-full max-w-sm overflow-hidden rounded-3xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewerStory.stories[0]?.imageUrl}
              alt=""
              className="max-h-[80dvh] w-full object-contain"
            />
            <p className="bg-black px-4 py-3 text-sm text-white">
              @{viewerStory.user.username}
              {viewerStory.stories[0]?.text
                ? ` — ${viewerStory.stories[0].text}`
                : ""}
            </p>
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
