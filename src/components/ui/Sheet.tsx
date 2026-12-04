"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  /** Başlık ile içerik arasına (ör. sekmeler) */
  toolbar?: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
  zIndex?: number;
  hideHeader?: boolean;
};

/**
 * Mobilde alttan açılan cam sayfa, masaüstünde ortalanmış modal.
 */
export function Sheet({
  open,
  onClose,
  eyebrow,
  title,
  description,
  children,
  toolbar,
  footer,
  maxWidth = "max-w-lg",
  zIndex = 2200,
  hideHeader = false,
}: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 flex items-end justify-center sm:items-center sm:p-6"
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Kapat"
        className="overlay cursor-default"
        onClick={onClose}
      />
      <div
        className={`animate-sheet glass-strong relative flex max-h-[92dvh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-[30px] sm:rounded-[20px]`}
      >
        <div className="flex shrink-0 justify-center pt-2.5 sm:hidden">
          <span className="grabber" />
        </div>
        {hideHeader && (
          <button
            type="button"
            onClick={onClose}
            className="btn btn-ghost btn-sm btn-icon absolute right-4 top-4 z-10 rounded-full"
            aria-label="Kapat"
          >
            <X size={17} />
          </button>
        )}
        {!hideHeader && (
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-4 pt-3 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              {eyebrow && <p className="eyebrow">{eyebrow}</p>}
              {title && (
                <h2 className="font-display mt-1.5 text-[26px] leading-tight">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
                  {description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="btn btn-ghost btn-sm btn-icon shrink-0 rounded-full"
              aria-label="Kapat"
            >
              <X size={17} />
            </button>
          </div>
        )}
        {toolbar && <div className="shrink-0 px-5 sm:px-6">{toolbar}</div>}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 pb-5 sm:px-6 sm:pb-6">
          {children}
        </div>
        {footer && (
          <div className="safe-bottom shrink-0 border-t border-[var(--line)] px-5 pt-4 sm:px-6 sm:pb-6">
            {footer}
          </div>
        )}
        {!footer && <div className="shrink-0 sm:hidden" style={{ height: "env(safe-area-inset-bottom)" }} />}
      </div>
    </div>
  );
}

/** Segment kontrol (sekmeler) */
export function Segmented<T extends string>({
  value,
  onChange,
  items,
  className = "",
}: {
  value: T;
  onChange: (v: T) => void;
  items: Array<{ id: T; label: ReactNode }>;
  className?: string;
}) {
  return (
    <div
      className={`no-scrollbar flex gap-0.5 overflow-x-auto rounded-[9px] border border-[var(--line)] bg-[var(--bg-sunken)] p-0.5 ${className}`}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`h-8 flex-1 shrink-0 whitespace-nowrap rounded-[7px] px-3 text-[13px] font-medium transition ${
              active
                ? "bg-[var(--surface)] text-[var(--ink)] shadow-[var(--shadow-sm),0_0_0_1px_var(--line)]"
                : "text-[var(--faint)] hover:text-[var(--ink)]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
