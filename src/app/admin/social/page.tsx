"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type Tab = "posts" | "stories" | "users";

type PostRow = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  user: {
    id: string;
    name: string;
    username: string;
    email: string;
    bannedAt: string | null;
  };
};

type StoryRow = {
  id: string;
  text: string | null;
  imageUrl: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    email: string;
    bannedAt: string | null;
  };
};

type UserRow = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: string;
  bannedAt: string | null;
  banReason: string | null;
  _count: { posts: number; stories: number; followers: number };
};

export default function AdminSocialPage() {
  const [tab, setTab] = useState<Tab>("posts");
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await fetch(`/api/admin/social?tab=${tab}`).then((r) =>
      r.json(),
    );
    if (tab === "posts") setPosts(data.posts ?? []);
    if (tab === "stories") setStories(data.stories ?? []);
    if (tab === "users") setUsers(data.users ?? []);
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "İşlem başarısız");
        return;
      }
      setMessage("Tamam");
      await load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminGate>
      <h2 className="text-xl font-bold">ST Sosyal yönetimi</h2>
      <p className="mt-1 text-sm text-[#5B6B7C]">
        Gönderi/hikaye silme, kullanıcı banlama ve içerik temizliği.
      </p>
      {message ? (
        <p className="mt-2 text-sm text-[#0654C7]">{message}</p>
      ) : null}

      <div className="mt-4 flex gap-2">
        {(
          [
            ["posts", "Gönderiler"],
            ["stories", "Hikayeler"],
            ["users", "Kullanıcılar"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            disabled={busy}
            onClick={() => setTab(id)}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              tab === id
                ? "bg-[#1A2332] text-white"
                : "border border-[#D5DEE8] bg-white"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "posts" ? (
        <div className="mt-4 space-y-3">
          {posts.map((post) => (
            <div
              key={post.id}
              className="rounded-2xl border border-[#D5DEE8] bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    @{post.user.username}{" "}
                    <span className="text-xs font-normal text-[#5B6B7C]">
                      {post.user.email}
                    </span>
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm">{post.text}</p>
                  <p className="mt-2 text-xs text-[#5B6B7C]">
                    ♥ {post.likeCount} ·{" "}
                    {new Date(post.createdAt).toLocaleString("tr-TR")}
                    {post.user.bannedAt ? " · BANNED" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className="rounded-lg border border-[#FECACA] px-2 py-1 text-xs font-semibold text-[#C2410C]"
                    onClick={() =>
                      void act({ action: "delete_post", postId: post.id })
                    }
                  >
                    Gönderiyi sil
                  </button>
                  <button
                    type="button"
                    disabled={busy || Boolean(post.user.bannedAt)}
                    className="rounded-lg border border-[#D5DEE8] px-2 py-1 text-xs font-semibold"
                    onClick={() =>
                      void act({
                        action: "ban_user",
                        userId: post.user.id,
                        reason: "Uygunsuz paylaşım",
                      })
                    }
                  >
                    Kullanıcıyı banla
                  </button>
                </div>
              </div>
            </div>
          ))}
          {!posts.length ? (
            <p className="text-sm text-[#5B6B7C]">Gönderi yok.</p>
          ) : null}
        </div>
      ) : null}

      {tab === "stories" ? (
        <div className="mt-4 space-y-3">
          {stories.map((story) => (
            <div
              key={story.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D5DEE8] bg-white p-4"
            >
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={story.imageUrl}
                  alt=""
                  className="h-16 w-16 rounded-xl object-cover"
                />
                <div>
                  <p className="font-semibold">@{story.user.username}</p>
                  <p className="text-sm text-[#5B6B7C]">
                    {story.text || "Metinsiz hikaye"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-[#FECACA] px-2 py-1 text-xs font-semibold text-[#C2410C]"
                onClick={() =>
                  void act({ action: "delete_story", storyId: story.id })
                }
              >
                Hikayeyi sil
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "users" ? (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-[#D5DEE8] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[#D5DEE8] bg-[#F3F6FB] text-xs uppercase text-[#5B6B7C]">
              <tr>
                <th className="px-3 py-2">Kullanıcı</th>
                <th className="px-3 py-2">Sosyal</th>
                <th className="px-3 py-2">Durum</th>
                <th className="px-3 py-2">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-[#D5DEE8]">
                  <td className="px-3 py-2">
                    <p className="font-semibold">
                      {u.name} @{u.username ?? "—"}
                    </p>
                    <p className="text-xs text-[#5B6B7C]">{u.email}</p>
                  </td>
                  <td className="px-3 py-2 text-[#5B6B7C]">
                    {u._count.posts} gönderi · {u._count.stories} hikaye ·{" "}
                    {u._count.followers} takipçi
                  </td>
                  <td className="px-3 py-2">
                    {u.bannedAt ? (
                      <span className="font-semibold text-[#C2410C]">
                        Banlı
                        {u.banReason ? ` — ${u.banReason}` : ""}
                      </span>
                    ) : (
                      <span className="text-[#0654C7]">{u.role}</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-2">
                      {u.bannedAt ? (
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded-lg border border-[#D5DEE8] px-2 py-1 text-xs font-semibold"
                          onClick={() =>
                            void act({ action: "unban_user", userId: u.id })
                          }
                        >
                          Ban kaldır
                        </button>
                      ) : u.role !== "ADMIN" ? (
                        <button
                          type="button"
                          disabled={busy}
                          className="rounded-lg border border-[#FECACA] px-2 py-1 text-xs font-semibold text-[#C2410C]"
                          onClick={() =>
                            void act({
                              action: "ban_user",
                              userId: u.id,
                              reason: "Admin tarafından banlandı",
                            })
                          }
                        >
                          Banla
                        </button>
                      ) : null}
                      <button
                        type="button"
                        disabled={busy}
                        className="rounded-lg border border-[#D5DEE8] px-2 py-1 text-xs font-semibold"
                        onClick={() =>
                          void act({
                            action: "delete_user_content",
                            userId: u.id,
                          })
                        }
                      >
                        İçerikleri sil
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </AdminGate>
  );
}
