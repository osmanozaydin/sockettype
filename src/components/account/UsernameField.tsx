"use client";

import { AtSign, Check, Loader2 } from "lucide-react";
import { cleanUsername, type UsernameStatus } from "./useUsernameCheck";

export function UsernameField({
  value,
  onChange,
  status,
  required,
}: {
  value: string;
  onChange: (v: string) => void;
  status: UsernameStatus;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="field-label">Kullanıcı adı</span>
      <span className="search-wrap block">
        <AtSign size={15} />
        <input
          value={value}
          onChange={(e) => onChange(cleanUsername(e.target.value))}
          minLength={3}
          maxLength={24}
          required={required}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoComplete="username"
          className="field mono pr-9"
          placeholder="kullaniciadi"
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
          {status.state === "checking" ? (
            <Loader2 size={15} className="animate-spin text-[var(--faint)]" />
          ) : status.state === "ok" ? (
            <Check size={15} className="text-[var(--ok)]" />
          ) : null}
        </span>
      </span>
      {status.state === "error" ? (
        <span className="mt-1 block text-[12px] text-[var(--bad)]">
          {status.message}
          {status.suggestion ? (
            <>
              {" · "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => onChange(status.suggestion!)}
              >
                @{status.suggestion}
              </button>{" "}
              uygun
            </>
          ) : null}
        </span>
      ) : (
        <span className="mt-1 block text-[12px] text-[var(--faint)]">
          ST Sosyal’de görünen adın · 3-24 karakter, harf, rakam ve _
        </span>
      )}
    </label>
  );
}
