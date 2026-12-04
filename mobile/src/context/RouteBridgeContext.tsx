import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { RoutePlan, SavedRouteSummary } from "@/src/api/types";

export type PendingMapRoute = {
  key: number;
  plan: RoutePlan;
  title?: string;
};

type RouteBridgeValue = {
  pending: PendingMapRoute | null;
  openSavedRoute: (route: SavedRouteSummary) => void;
  consumePending: () => PendingMapRoute | null;
};

const RouteBridgeContext = createContext<RouteBridgeValue | null>(null);

export function RouteBridgeProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingMapRoute | null>(null);
  const pendingRef = useRef<PendingMapRoute | null>(null);
  const keyRef = useRef(0);

  const openSavedRoute = useCallback((route: SavedRouteSummary) => {
    if (!route.plan) return;
    keyRef.current += 1;
    const next: PendingMapRoute = {
      key: keyRef.current,
      plan: route.plan,
      title: route.title,
    };
    pendingRef.current = next;
    setPending(next);
  }, []);

  const consumePending = useCallback(() => {
    const taken = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    return taken;
  }, []);

  const value = useMemo(
    () => ({ pending, openSavedRoute, consumePending }),
    [pending, openSavedRoute, consumePending],
  );

  return (
    <RouteBridgeContext.Provider value={value}>
      {children}
    </RouteBridgeContext.Provider>
  );
}

export function useRouteBridge() {
  const ctx = useContext(RouteBridgeContext);
  if (!ctx) {
    throw new Error("useRouteBridge RouteBridgeProvider içinde kullanılmalı");
  }
  return ctx;
}
