"use client";

import { useEffect, useState } from "react";

export type UsernameStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "ok" }
  | { state: "error"; message: string; suggestion?: string };

/**
 * Kullanıcı adının uygunluğunu 350 ms gecikmeyle kontrol eder.
 * `original` (mevcut kullanıcı adı) ile aynıysa kontrol etmez.
 */
export function useUsernameCheck(value: string, original?: string | null) {
  const [result, setResult] = useState<{ for: string; status: UsernameStatus } | null>(null);
  const v = value.trim().toLowerCase();
  const skip = !v || v === (original ?? "").toLowerCase();

  useEffect(() => {
    if (skip) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      fetch(`/api/auth/username?u=${encodeURIComponent(v)}`)
        .then((r) => r.json())
        .then((d: { available?: boolean; error?: string; suggestion?: string }) => {
          if (cancelled) return;
          setResult({
            for: v,
            status: d.available
              ? { state: "ok" }
              : {
                  state: "error",
                  message: d.error ?? "Kullanılamaz",
                  suggestion: d.suggestion,
                },
          });
        })
        .catch(() => {
          if (!cancelled) setResult({ for: v, status: { state: "idle" } });
        });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [v, skip]);

  if (skip) return { state: "idle" } as UsernameStatus;
  if (!result || result.for !== v) return { state: "checking" } as UsernameStatus;
  return result.status;
}

export function cleanUsername(input: string) {
  return input.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "").slice(0, 24);
}
