import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type {
  AuthUser,
  BrandItem,
  CatalogVariant,
  GeoPlace,
  RoutePlan,
  SavedRouteSummary,
  SocialComment,
  SocialPost,
  SocialProfile,
  SocialStoryGroup,
  StoryOverlay,
  SocialUser,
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

  register(
    name: string,
    email: string,
    password: string,
    birthDate: string,
  ) {
    return request<{ user: AuthUser; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name,
        email,
        password,
        birthDate,
        acceptedTerms: true,
      }),
    });
  },

  absoluteUrl(path?: string | null) {
    if (!path) return null;
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
  },

  uploadImage(
    dataUrl: string,
    folder: "news" | "social" | "avatars" | "stories" = "social",
  ) {
    return request<{ url: string }>("/api/upload", {
      method: "POST",
      body: JSON.stringify({ dataUrl, folder }),
    });
  },

  getNews(limit = 30) {
    return request<{
      articles: Array<{
        id: string;
        title: string;
        slug: string;
        summary: string;
        coverImage: string | null;
        publishedAt: string;
      }>;
    }>(`/api/news?limit=${limit}`);
  },

  getNewsArticle(slug: string) {
    return request<{
      article: {
        id: string;
        title: string;
        slug: string;
        summary: string;
        content: string;
        coverImage: string | null;
        publishedAt: string;
        author: { name: string };
      };
    }>(`/api/news/${encodeURIComponent(slug)}`);
  },

  getSocialPosts(params?: {
    mode?: "feed" | "following";
    hashtag?: string;
    topic?: string;
    userId?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.mode) search.set("mode", params.mode);
    if (params?.hashtag) search.set("hashtag", params.hashtag);
    if (params?.topic) search.set("topic", params.topic);
    if (params?.userId) search.set("userId", params.userId);
    const qs = search.toString();
    return request<{ posts: SocialPost[] }>(
      `/api/social/posts${qs ? `?${qs}` : ""}`,
    );
  },

  createPost(body: { text: string; imageUrl?: string; topicIds?: string[] }) {
    return request<{ post: SocialPost }>("/api/social/posts", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  deletePost(postId: string) {
    return request<{ ok: boolean }>(`/api/social/posts/${postId}`, {
      method: "DELETE",
    });
  },

  toggleLike(postId: string) {
    return request<{ liked: boolean; likeCount: number }>(
      `/api/social/posts/${postId}/like`,
      { method: "POST" },
    );
  },

  getComments(postId: string) {
    return request<{ comments: SocialComment[] }>(
      `/api/social/posts/${postId}/comments`,
    );
  },

  addComment(postId: string, text: string) {
    return request<{ comment: SocialComment; commentCount: number }>(
      `/api/social/posts/${postId}/comments`,
      { method: "POST", body: JSON.stringify({ text }) },
    );
  },

  deleteComment(commentId: string) {
    return request<{ ok: boolean; commentCount: number }>(
      `/api/social/comments/${commentId}`,
      { method: "DELETE" },
    );
  },

  getStories() {
    return request<{ groups: SocialStoryGroup[] }>("/api/social/stories");
  },

  createStory(body: {
    mediaUrl: string;
    mediaType: "image" | "video";
    overlays: StoryOverlay[];
  }) {
    return request<{ story: { id: string } }>("/api/social/stories", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  deleteStory(id: string) {
    return request<{ ok: true }>(`/api/social/stories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  searchUsers(q: string) {
    return request<{ users: SocialUser[] }>(
      `/api/social/users?q=${encodeURIComponent(q)}`,
    );
  },

  /** Cihazdaki dosyayı (foto/video) multipart olarak yükler; base64'e çevirmez. */
  async uploadFile(
    file: { uri: string; mimeType: string; name?: string },
    folder: "social" | "avatars" | "stories" = "stories",
  ) {
    const token = await getToken();
    const form = new FormData();
    const ext = file.mimeType.split("/")[1]?.replace("quicktime", "mov").replace("jpeg", "jpg");
    form.append("file", {
      uri: file.uri,
      type: file.mimeType,
      name: file.name ?? `upload.${ext ?? "bin"}`,
    } as unknown as Blob);
    form.append("folder", folder);
    // SDK 58'de global fetch expo/fetch; React Native'in {uri} dosya parçalarını
    // desteklemiyor ("Unsupported FormDataPart implementation"). XMLHttpRequest
    // RN'nin kendi ağ katmanını kullanır ve dosyayı diskten akıtarak yükler.
    const { status, body } = await new Promise<{ status: number; body: string }>(
      (resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${apiBaseUrl}/api/upload`);
        xhr.setRequestHeader("Accept", "application/json");
        if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
        xhr.timeout = 120_000;
        xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
        xhr.onerror = () => reject(new Error("Bağlantı hatası, yükleme yapılamadı."));
        xhr.ontimeout = () => reject(new Error("Yükleme zaman aşımına uğradı."));
        xhr.send(form);
      },
    );
    let data: { url?: string; error?: string } = {};
    try {
      data = JSON.parse(body) as typeof data;
    } catch {
      // gövde JSON değil
    }
    if (status < 200 || status >= 300 || !data.url) {
      throw new Error(data.error ?? `Yükleme başarısız (${status})`);
    }
    return { url: data.url };
  },

  getDiscover() {
    return request<{
      hashtags: Array<{ tag: string; count: number }>;
      topics: Array<{
        id: string;
        name: string;
        slug: string;
        description: string;
        postCount: number;
      }>;
      trending: Array<{
        id: string;
        text: string;
        imageUrl: string | null;
        likeCount: number;
        commentCount: number;
        user: SocialUser;
      }>;
    }>("/api/social/discover");
  },

  getSocialProfile(username: string) {
    return request<{ profile: SocialProfile; posts: SocialPost[] }>(
      `/api/social/profile/${encodeURIComponent(username)}`,
    );
  },

  toggleFollow(userId: string) {
    return request<{ following: boolean }>("/api/social/follow", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  updateProfile(body: {
    name?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string | null;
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
