"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie } from "lucide-react";

const KEY = "sockettype_cookie_consent";

type Consent = "accepted" | "rejected";

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw !== "accepted" && raw !== "rejected") setVisible(true);
    } catch {
      setVisible(true);
    }
  }, []);

  function choose(value: Consent) {
    try {
      localStorage.setItem(KEY, value);
    } catch {
      // ignore
    }
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[3000] flex justify-center p-3 sm:p-5"
      style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
    >
      <div className="glass-strong animate-sheet pointer-events-auto flex w-full max-w-2xl flex-col gap-4 rounded-[20px] p-4 sm:flex-row sm:items-center sm:p-5">
        <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[var(--amber-soft)] text-[var(--amber)] sm:grid">
          <Cookie size={20} />
        </span>
        <div className="flex-1">
          <p className="text-[15px] font-semibold">Çerez kullanımı</p>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
            Oturum ve temel işlevler için zorunlu çerezler kullanıyoruz.{" "}
            <Link href="/yasal/cerez" className="font-semibold text-[var(--accent)]">
              Çerez Politikası
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="btn btn-ghost flex-1 sm:flex-none"
          >
            Reddet
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="btn btn-white flex-1 sm:flex-none"
          >
            Kabul et
          </button>
        </div>
      </div>
    </div>
  );
}
