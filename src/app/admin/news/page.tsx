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
      <h2 className="font-display text-[22px] font-semibold tracking-tight">Haberler</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        EV haberleri ekleyin, kapak görseli yükleyin, yayına alın.
      </p>
      {message ? (
        <p className="mt-2 text-sm text-[var(--accent)]">{message}</p>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="mt-4 space-y-3 panel p-4"
      >
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Başlık"
          className="field"
        />
        <textarea
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="Özet"
          rows={2}
          className="field h-auto py-2.5"
        />
        <textarea
          required
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="İçerik"
          rows={8}
          className="field h-auto py-2.5"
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
            className="field min-w-[240px] flex-1"
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="check"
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
            className="h-36 w-full max-w-md rounded-[var(--radius-md)] object-cover"
          />
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary"
        >
          {busy ? "Kaydediliyor…" : "Haber ekle"}
        </button>
      </form>

      <div className="mt-6 space-y-3">
        {articles.map((article) => (
          <div
            key={article.id}
            className="flex flex-wrap items-start justify-between gap-3 panel p-4"
          >
            <div>
              <p className="font-semibold">{article.title}</p>
              <p className="text-xs text-[var(--muted)]">
                /{article.slug} ·{" "}
                {article.published ? "Yayında" : "Taslak"}
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">{article.summary}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => void togglePublish(article)}
              >
                {article.published ? "Yayından kaldır" : "Yayınla"}
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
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
