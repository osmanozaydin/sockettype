"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";

export function AdminGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    void fetch("/api/admin/me")
      .then(async (res) => {
        setState(res.ok ? "ok" : "denied");
      })
      .catch(() => setState("denied"));
  }, []);

  if (state === "loading") {
    return <p className="text-sm text-[#5B6B7C]">Yetki kontrol ediliyor…</p>;
  }

  if (state === "denied") {
    return (
      <div className="rounded-2xl border border-[#D5DEE8] bg-white p-6">
        <h2 className="text-lg font-bold">Yetkisiz erişim</h2>
        <p className="mt-2 text-sm text-[#5B6B7C]">
          Admin paneli için giriş yapmış ve admin yetkili bir hesap gerekir.
          `ADMIN_EMAILS` env veya kullanıcı rolü `ADMIN` olmalı.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex rounded-xl bg-[#0A6EFF] px-4 py-2 text-sm font-semibold text-white"
        >
          Ana sayfa
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
