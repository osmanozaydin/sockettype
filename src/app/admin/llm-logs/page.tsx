"use client";

import { useEffect, useState } from "react";
import { AdminGate } from "@/components/admin/AdminGate";

type LogRow = {
  id: string;
  provider: string;
  kind: string;
  model: string;
  status: string;
  durationMs: number;
  error: string | null;
  createdAt: string;
  user: { email: string; name: string } | null;
  requestJson: string;
  responseJson: string | null;
};

export default function AdminLlmLogsPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [kind, setKind] = useState("");
  const [selected, setSelected] = useState<LogRow | null>(null);

  async function load(nextKind = kind) {
    const qs = nextKind ? `?kind=${encodeURIComponent(nextKind)}` : "";
    const data = await fetch(`/api/admin/llm-logs${qs}`).then((r) => r.json());
    setLogs(data.logs ?? []);
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AdminGate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-[22px] font-semibold tracking-tight">LLM logları</h2>
        <div className="flex gap-2">
          {[
            ["", "Tümü"],
            ["chat", "DeepSeek chat"],
            ["systemone", "Laya karar"],
          ].map(([value, label]) => (
            <button
              key={value || "all"}
              type="button"
              onClick={() => {
                setKind(value);
                void load(value);
              }}
              className={`chip ${
                kind === value
                  ? "!border-[var(--ink)] !bg-[var(--ink)] !text-[var(--bg)]" : ""
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {logs.map((l) => (
          <button
            key={l.id}
            type="button"
            onClick={() => setSelected(l)}
            className="block w-full panel px-4 py-3 text-left hover:bg-[var(--surface-hover)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">
                {l.kind} · {l.model}
              </p>
              <p
                className={`text-xs font-bold ${
                  l.status === "ok" ? "text-[var(--teal)]" : "text-[var(--danger)]"
                }`}
              >
                {l.status} · {l.durationMs}ms
              </p>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {new Date(l.createdAt).toLocaleString("tr-TR")}
              {l.user ? ` · ${l.user.email}` : ""}
              {l.error ? ` · ${l.error}` : ""}
            </p>
          </button>
        ))}
        {logs.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Henüz log yok.</p>
        ) : null}
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="max-h-[85vh] w-full max-w-3xl overflow-auto rounded-[var(--radius-lg)] bg-[var(--surface)] p-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold">
                {selected.kind} / {selected.model}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSelected(null)}
              >
                Kapat
              </button>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">İstek</p>
            <pre className="mt-1 overflow-x-auto rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-xs">
              {JSON.stringify(JSON.parse(selected.requestJson || "{}"), null, 2)}
            </pre>
            <p className="mt-3 text-xs text-[var(--muted)]">Yanıt</p>
            <pre className="mt-1 overflow-x-auto rounded-[var(--radius-md)] bg-[var(--surface-2)] p-3 text-xs">
              {selected.responseJson
                ? JSON.stringify(JSON.parse(selected.responseJson), null, 2)
                : selected.error || "—"}
            </pre>
          </div>
        </div>
      ) : null}
    </AdminGate>
  );
}
