"use client";

import type { ReactNode } from "react";

/** Layout zaten sunucu tarafında requireAdmin + redirect yapıyor. */
export function AdminGate({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
