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
  /** Herhangi bir planı (ör. ST Sosyal'de paylaşılan rota) haritada aç */
  openPlan: (plan: RoutePlan, title?: string) => void;
  consumePending: () => PendingMapRoute | null;
};

const RouteBridgeContext = createContext<RouteBridgeValue | null>(null);

export function RouteBridgeProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingMapRoute | null>(null);
  const pendingRef = useRef<PendingMapRoute | null>(null);
  const keyRef = useRef(0);

  const openPlan = useCallback((plan: RoutePlan, title?: string) => {
    keyRef.current += 1;
    const next: PendingMapRoute = { key: keyRef.current, plan, title };
    pendingRef.current = next;
    setPending(next);
  }, []);

  const openSavedRoute = useCallback(
    (route: SavedRouteSummary) => {
      if (route.plan) openPlan(route.plan, route.title);
    },
    [openPlan],
  );

  const consumePending = useCallback(() => {
    const taken = pendingRef.current;
    pendingRef.current = null;
    setPending(null);
    return taken;
  }, []);

  const value = useMemo(
    () => ({ pending, openSavedRoute, openPlan, consumePending }),
    [pending, openSavedRoute, openPlan, consumePending],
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
