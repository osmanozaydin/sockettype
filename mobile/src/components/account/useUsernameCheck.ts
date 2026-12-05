import { useEffect, useState } from "react";
import { api } from "@/src/api/client";

export type UsernameStatus =
  | { state: "idle" }
  | { state: "checking" }
  | { state: "ok" }
  | { state: "error"; message: string; suggestion?: string | null };

export function cleanUsername(input: string) {
  return input
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
}

/** Kullanıcı adını 350 ms gecikmeyle sunucuda kontrol eder; `original` ile aynıysa atlar. */
export function useUsernameCheck(value: string, original?: string | null): UsernameStatus {
  const [result, setResult] = useState<{ for: string; status: UsernameStatus } | null>(null);
  const v = value.trim().toLowerCase();
  const skip = !v || v === (original ?? "").toLowerCase();

  useEffect(() => {
    if (skip) return;
    let cancelled = false;
    const t = setTimeout(() => {
      api
        .checkUsername(v)
        .then((d) => {
          if (cancelled) return;
          setResult({
            for: v,
            status: d.available
              ? { state: "ok" }
              : { state: "error", message: d.error ?? "Kullanılamaz", suggestion: d.suggestion },
          });
        })
        .catch(() => {
          if (!cancelled) setResult({ for: v, status: { state: "idle" } });
        });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [v, skip]);

  if (skip) return { state: "idle" };
  if (!result || result.for !== v) return { state: "checking" };
  return result.status;
}
