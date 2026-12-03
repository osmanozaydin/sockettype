import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type {
  AuthUser,
  StationDetail,
  StationsResponse,
} from "./types";

const TOKEN_KEY = "sockettype_token";

const apiBaseUrl =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  "https://sockettype.com";

type ApiError = { error?: string };

async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setToken(token: string | null) {
  if (!token) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await getToken();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) {
    throw new Error(data.error ?? `İstek başarısız (${res.status})`);
  }
  return data;
}

export const api = {
  baseUrl: apiBaseUrl,

  getStations(params?: {
    q?: string;
    brand?: string;
    available?: boolean;
    green?: boolean;
    refresh?: boolean;
  }) {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.brand) search.set("brand", params.brand);
    if (params?.available) search.set("available", "true");
    if (params?.green) search.set("green", "EVET");
    if (params?.refresh) search.set("refresh", "1");
    const qs = search.toString();
    return request<StationsResponse>(`/api/stations${qs ? `?${qs}` : ""}`);
  },

  getStation(id: number) {
    return request<StationDetail>(`/api/stations/${id}`);
  },

  me() {
    return request<{ user: AuthUser | null }>("/api/auth/me");
  },

  login(email: string, password: string) {
    return request<{ user: AuthUser; token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  register(name: string, email: string, password: string) {
    return request<{ user: AuthUser; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  getFavorites() {
    return request<{ stationIds: number[] }>("/api/favorites");
  },

  addFavorite(stationId: number) {
    return request<{ ok: boolean }>("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ stationId }),
    });
  },

  removeFavorite(stationId: number) {
    return request<{ ok: boolean }>("/api/favorites", {
      method: "DELETE",
      body: JSON.stringify({ stationId }),
    });
  },
};
