import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { VoipCall } from "@/modules/voip-call";
import { api, setToken } from "@/src/api/client";
import type { AuthUser } from "@/src/api/types";
import { ensureDevice } from "@/src/lib/e2e";

type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  favorites: number[];
  login: (email: string, password: string) => Promise<void>;
  register: (body: {
    name: string;
    username: string;
    email: string;
    password: string;
    birthDate: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshFavorites: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUserLocal: (user: AuthUser) => void;
  toggleFavorite: (stationId: number) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState<number[]>([]);

  const refreshFavorites = useCallback(async () => {
    try {
      const data = await api.getFavorites();
      setFavorites(data.stationIds ?? []);
    } catch {
      setFavorites([]);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.me();
      setUser(data.user);
      if (data.user) await refreshFavorites();
    } catch {
      setUser(null);
    }
  }, [refreshFavorites]);

  // Şifreli DM için bu cihazın anahtarını kaydet (kullanıcı değişince bir kez)
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    ensureDevice(userId).catch(() => undefined);
  }, [userId]);

  const setUserLocal = useCallback((next: AuthUser) => {
    setUser(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.me();
        if (cancelled) return;
        setUser(data.user);
        if (data.user) {
          await refreshFavorites();
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshFavorites]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api.login(email, password);
    await setToken(data.token);
    setUser(data.user);
    await refreshFavorites();
  }, [refreshFavorites]);

  const register = useCallback(
    async (body: {
      name: string;
      username: string;
      email: string;
      password: string;
      birthDate: string;
    }) => {
      const data = await api.register(body);
      await setToken(data.token);
      setUser(data.user);
      await refreshFavorites();
      return data.user;
    },
    [refreshFavorites],
  );

  const logout = useCallback(async () => {
    // Bu telefon artık bu hesaba gelen aramalarla çalmasın
    const voipToken = await VoipCall?.register().catch(() => null);
    if (voipToken) await api.unregisterVoipToken(voipToken).catch(() => undefined);
    try {
      await api.logout();
    } catch {
      // ignore
    }
    await setToken(null);
    setUser(null);
    setFavorites([]);
  }, []);

  const toggleFavorite = useCallback(
    async (stationId: number) => {
      if (!user) throw new Error("Giriş gerekli");
      const isFav = favorites.includes(stationId);
      if (isFav) {
        await api.removeFavorite(stationId);
        setFavorites((prev) => prev.filter((id) => id !== stationId));
      } else {
        await api.addFavorite(stationId);
        setFavorites((prev) => [...prev, stationId]);
      }
    },
    [favorites, user],
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      favorites,
      login,
      register,
      logout,
      refreshFavorites,
      refreshUser,
      setUserLocal,
      toggleFavorite,
    }),
    [
      user,
      loading,
      favorites,
      login,
      register,
      logout,
      refreshFavorites,
      refreshUser,
      setUserLocal,
      toggleFavorite,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth AuthProvider içinde kullanılmalı");
  return ctx;
}
