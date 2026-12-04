"use client";

import { FormEvent, useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type Article = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
};

async function fileToDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Dosya okunamadı"));
    reader.readAsDataURL(file);
  });
}

export default function AdminNewsPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [published, setPublished] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    const data = await fetch("/api/admin/news").then((r) => r.json());
    setArticles(data.articles ?? []);
  }

  useEffect(() => {
    void load();
  }, []);

  async function onUpload(file: File | null) {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, folder: "news" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Görsel yüklenemedi");
        return;
      }
      setCoverImage(data.url);
      setMessage("Görsel yüklendi");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          summary,
          content,
          coverImage,
          published,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Kayıt başarısız");
        return;
      }
      setTitle("");
      setSummary("");
      setContent("");
      setCoverImage("");
      setMessage("Haber kaydedildi");
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(article: Article) {
    await fetch("/api/admin/news", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: article.id, published: !article.published }),
    });
    await load();
  }

  async function remove(id: string) {
    await fetch(`/api/admin/news?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    await load();
  }

  return (
    <AdminGate>
      <h2 className="text-xl font-bold">Haberler</h2>
      <p className="mt-1 text-sm text-[#5B6B7C]">
        EV haberleri ekleyin, kapak görseli yükleyin, yayına alın.
      </p>
      {message ? (
        <p className="mt-2 text-sm text-[#0654C7]">{message}</p>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="mt-4 space-y-3 rounded-2xl border border-[#D5DEE8] bg-white p-4"
      >
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Başlık"
          className="w-full rounded-xl border border-[#D5DEE8] px-3 py-2"
        />
        <textarea
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Özet"
          rows={2}
          className="w-full rounded-xl border border-[#D5DEE8] px-3 py-2"
        />
        <textarea
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="İçerik"
          rows={8}
          className="w-full rounded-xl border border-[#D5DEE8] px-3 py-2"
        />
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            accept="image/*"
            onChange={(e) => void onUpload(e.target.files?.[0] ?? null)}
          />
          <input
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            placeholder="Kapak görsel URL /uploads/..."
            className="min-w-[240px] flex-1 rounded-xl border border-[#D5DEE8] px-3 py-2"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
            />
            Yayınla
          </label>
        </div>
        {coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverImage}
            alt=""
            className="h-36 w-full max-w-md rounded-xl object-cover"
          />
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#0A6EFF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Kaydediliyor…" : "Haber ekle"}
        </button>
      </form>

      <div className="mt-6 space-y-3">
        {articles.map((article) => (
          <div
            key={article.id}
            className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#D5DEE8] bg-white p-4"
          >
            <div>
              <p className="font-semibold">{article.title}</p>
              <p className="text-xs text-[#5B6B7C]">
                /{article.slug} ·{" "}
                {article.published ? "Yayında" : "Taslak"}
              </p>
              <p className="mt-1 text-sm text-[#5B6B7C]">{article.summary}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded-lg border border-[#D5DEE8] px-2 py-1 text-xs font-semibold"
                onClick={() => void togglePublish(article)}
              >
                {article.published ? "Yayından kaldır" : "Yayınla"}
              </button>
              <button
                type="button"
                className="rounded-lg border border-[#FECACA] px-2 py-1 text-xs font-semibold text-[#C2410C]"
                onClick={() => void remove(article.id)}
              >
                Sil
              </button>
            </div>
          </div>
        ))}
      </div>
    </AdminGate>
  );
}
