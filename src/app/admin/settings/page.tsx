"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";
import type { AppSettings } from "@/lib/app-settings";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((data) => setSettings(data.settings ?? null));
  }, []);

  async function save() {
    if (!settings) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Kaydedilemedi");
      setSettings(data.settings);
      setMessage("Ayarlar kaydedildi");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Hata");
    } finally {
      setBusy(false);
    }
  }

  if (!settings) {
    return (
      <AdminGate>
        <p className="text-sm text-[#5B6B7C]">Ayarlar yükleniyor…</p>
      </AdminGate>
    );
  }

  return (
    <AdminGate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Site / Mobil / LLM ayarları</h2>
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="rounded-xl bg-[#0A6EFF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Kaydediliyor…" : "Kaydet"}
        </button>
      </div>
      {message ? <p className="mt-2 text-sm text-[#0654C7]">{message}</p> : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
          <h3 className="font-semibold">Site</h3>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Başlık
            <input
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.site.title}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  site: { ...settings.site, title: e.target.value },
                })
              }
            />
          </label>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Destek e-posta
            <input
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.site.supportEmail}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  site: { ...settings.site, supportEmail: e.target.value },
                })
              }
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.site.maintenanceMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  site: {
                    ...settings.site,
                    maintenanceMode: e.target.checked,
                  },
                })
              }
            />
            Bakım modu
          </label>
        </section>

        <section className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
          <h3 className="font-semibold">Mobil</h3>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Min sürüm
            <input
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.mobile.minAppVersion}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  mobile: {
                    ...settings.mobile,
                    minAppVersion: e.target.value,
                  },
                })
              }
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.mobile.forceUpdate}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  mobile: {
                    ...settings.mobile,
                    forceUpdate: e.target.checked,
                  },
                })
              }
            />
            Zorunlu güncelleme
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.mobile.routeUsesFavoriteBrands}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  mobile: {
                    ...settings.mobile,
                    routeUsesFavoriteBrands: e.target.checked,
                  },
                })
              }
            />
            Rotada favori firmaları kullan
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.mobile.showBrandFallbackPrompt}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  mobile: {
                    ...settings.mobile,
                    showBrandFallbackPrompt: e.target.checked,
                  },
                })
              }
            />
            Favori yetmezse uyarı göster
          </label>
        </section>

        <section className="rounded-2xl border border-[#D5DEE8] bg-white p-4">
          <h3 className="font-semibold">LLM</h3>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.llm.enabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: { ...settings.llm, enabled: e.target.checked },
                })
              }
            />
            LLM açık
          </label>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Chat model (DeepSeek)
            <input
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.llm.chatModel}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: { ...settings.llm, chatModel: e.target.value },
                })
              }
            />
          </label>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Karar model (Laya)
            <input
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.llm.layaModel}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: { ...settings.llm, layaModel: e.target.value },
                })
              }
            />
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.llm.useLayaGate}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: { ...settings.llm, useLayaGate: e.target.checked },
                })
              }
            />
            Laya kapısı
          </label>
          <label className="mt-3 flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={settings.llm.useDeepSeekTools}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: {
                    ...settings.llm,
                    useDeepSeekTools: e.target.checked,
                  },
                })
              }
            />
            DeepSeek tool-calling
          </label>
          <label className="mt-3 block text-xs font-semibold text-[#5B6B7C]">
            Max tool turu
            <input
              type="number"
              min={1}
              max={12}
              className="mt-1 w-full rounded-xl border border-[#D5DEE8] px-3 py-2 text-sm"
              value={settings.llm.maxToolRounds}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  llm: {
                    ...settings.llm,
                    maxToolRounds: Number(e.target.value) || 6,
                  },
                })
              }
            />
          </label>
        </section>
      </div>
    </AdminGate>
  );
}
