import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type {
  AuthUser,
  BrandItem,
  CatalogVariant,
  GeoPlace,
  RoutePlan,
  SavedRouteSummary,
  StationDetail,
  StationsResponse,
  UserSettings,
  UserVehicle,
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

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    brands?: string;
    available?: boolean;
    green?: boolean;
    refresh?: boolean;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  }) {
    const search = new URLSearchParams();
    if (params?.q) search.set("q", params.q);
    if (params?.brand) search.set("brand", params.brand);
    if (params?.brands) search.set("brands", params.brands);
    if (params?.available) search.set("available", "true");
    if (params?.green) search.set("green", "EVET");
    if (params?.refresh) search.set("refresh", "1");
    if (params?.lat != null) search.set("lat", String(params.lat));
    if (params?.lng != null) search.set("lng", String(params.lng));
    if (params?.radiusKm != null) search.set("radiusKm", String(params.radiusKm));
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

  updateProfile(body: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }) {
    return request<{ user: AuthUser; token?: string }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
    });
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

  getVehicles() {
    return request<{ vehicles: UserVehicle[] }>("/api/vehicles");
  },

  createVehicle(body: {
    catalogId: string;
    plate?: string | null;
    nickname?: string | null;
  }) {
    return request<{ vehicle: UserVehicle }>("/api/vehicles", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  deleteVehicle(id: string) {
    return request<{ ok: boolean }>(`/api/vehicles/${id}`, {
      method: "DELETE",
    });
  },

  getCatalogBrands() {
    return request<{ brands: string[] }>("/api/vehicles/catalog");
  },

  getCatalogModels(brand: string) {
    return request<{ models: string[] }>(
      `/api/vehicles/catalog?brand=${encodeURIComponent(brand)}`,
    );
  },

  getCatalogVariants(brand: string, model: string) {
    return request<{ variants: CatalogVariant[] }>(
      `/api/vehicles/catalog?brand=${encodeURIComponent(brand)}&model=${encodeURIComponent(model)}`,
    );
  },

  geocode(q: string) {
    return request<{ results: GeoPlace[] }>(
      `/api/geocode?q=${encodeURIComponent(q)}`,
    );
  },

  planRoute(body: {
    origin: GeoPlace;
    destination: GeoPlace;
    wltpKm: number;
    startSoc: number;
    endSoc: number;
    chargeTargetSoc: number;
    preferredBrands?: string[];
    allowOtherBrands?: boolean;
    useLlm?: boolean;
  }) {
    return request<RoutePlan>("/api/route/plan", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  getSettings() {
    return request<{ settings: UserSettings }>("/api/settings");
  },

  updateSettings(body: {
    defaultEndSoc?: number;
    chargeTargetSoc?: number;
  }) {
    return request<{ settings: UserSettings }>("/api/settings", {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  getBrands(q?: string) {
    const qs = q?.trim()
      ? `?q=${encodeURIComponent(q.trim())}`
      : "";
    return request<{ brands: BrandItem[]; total: number }>(`/api/brands${qs}`);
  },

  getFavoriteBrands() {
    return request<{ brands: BrandItem[] }>("/api/favorite-brands");
  },

  setFavoriteBrands(brandIds: string[]) {
    return request<{ brands: BrandItem[] }>("/api/favorite-brands", {
      method: "PUT",
      body: JSON.stringify({ brandIds }),
    });
  },

  getSavedRoutes() {
    return request<{ routes: SavedRouteSummary[] }>("/api/saved-routes");
  },

  saveRoute(body: {
    title: string;
    originLabel: string;
    originLat: number;
    originLng: number;
    destinationLabel: string;
    destinationLat: number;
    destinationLng: number;
    plan: RoutePlan;
  }) {
    return request<{ route: { id: string } }>("/api/saved-routes", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  deleteSavedRoute(id: string) {
    return request<{ ok: boolean }>(`/api/saved-routes/${id}`, {
      method: "DELETE",
    });
  },
};
