"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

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
    <div className="fixed inset-x-0 bottom-0 z-[3000] p-3 sm:p-4">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-3xl border border-[var(--line)] bg-white/95 p-4 shadow-[var(--map-shadow)] backdrop-blur md:flex-row md:items-center">
        <div className="flex-1">
          <p className="font-[family-name:var(--font-display)] text-base font-bold">
            Çerez kullanımı
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Oturum ve temel işlevler için zorunlu çerezler kullanıyoruz. Detaylar
            için{" "}
            <Link href="/yasal/cerez" className="font-semibold text-[var(--accent)]">
              Çerez Politikası
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="rounded-2xl border border-[var(--line)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg)]"
          >
            Reddet
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-strong)]"
          >
            Kabul et
          </button>
        </div>
      </div>
    </div>
  );
}
