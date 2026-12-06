import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type { CallLog } from "@/src/lib/call-format";
import type {
  AppNotification,
  AuthUser,
  BlockedUser,
  DmConversation,
  DmDevice,
  DmEnvelope,
  DmRawMessage,
  FollowListUser,
  FollowRequestItem,
  PostBrandTag,
  PostStationTag,
  ReportReason,
  ReportTarget,
  StationCommunity,
  StationStatus,
  BrandItem,
  CatalogVariant,
  GeoPlace,
  RoutePlan,
  SavedRouteSummary,
  SocialComment,
  SocialPost,
  SocialProfile,
  SocialSearchUser,
  SocialStoryGroup,
  StoryOverlay,
  SocialUser,
  StationDetail,
  StationsResponse,
  UserSettings,
  UserVehicle,
  Club,
  CorridorStation,
  RouteStrategy,
  RouteViaItem,
  SocketFilter,
} from "./types";

const TOKEN_KEY = "sockettype_token";

const apiBaseUrl =
  (Constants.expoConfig?.extra?.apiBaseUrl as string | undefined) ??
  "https://sockettype.com";

type ApiError = { error?: string };

/** Kilit ekranında (VoIP push ile uyanınca) da okunabilsin */
const TOKEN_OPTS = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
let tokenMigrated = false;

async function getToken() {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY, TOKEN_OPTS);
    if (token && !tokenMigrated) {
      // Eski kayıtlar "yalnızca kilit açıkken" erişimliydi; bir kez yeniden yaz
      tokenMigrated = true;
      await SecureStore.setItemAsync(TOKEN_KEY, token, TOKEN_OPTS).catch(() => undefined);
    }
    return token;
  } catch {
    return null;
  }
}

export async function setToken(token: string | null) {
  if (!token) {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token, TOKEN_OPTS);
  tokenMigrated = true;
}

/** Hata fırlatmadan durum koduyla döner (arama sinyalleri için). */
async function rawJson<T>(path: string, init: RequestInit = {}) {
  const token = await getToken();
  const res = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; stale?: boolean; busy?: boolean };
  return { ok: res.ok, status: res.status, data };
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

/** Admin ekranları gibi ayrı modüllerin aynı kimlik doğrulamalı istemciyi kullanması için. */
export { request as apiRequest };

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

  register(body: {
    name: string;
    username: string;
    email: string;
    password: string;
    birthDate: string;
  }) {
    return request<{ user: AuthUser; token: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ ...body, acceptedTerms: true }),
    });
  },

  /** Kullanıcı adı uygunluğu; `name` ile boş `u` gönderilirse öneri döner. */
  checkUsername(u: string, name?: string) {
    const qs = new URLSearchParams({ u });
    if (name) qs.set("name", name);
    return request<{
      available: boolean;
      error?: string;
      suggestion?: string | null;
    }>(`/api/auth/username?${qs.toString()}`);
  },

  searchSocial(q: string) {
    return request<{
      users: SocialSearchUser[];
      posts: SocialPost[];
      hashtags: Array<{ tag: string; count: number }>;
    }>(`/api/social/search?q=${encodeURIComponent(q)}`);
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
    mode?: "feed" | "following" | "saved" | "routes" | "clubs";
    club?: string;
    hashtag?: string;
    topic?: string;
    userId?: string;
    station?: number;
    brand?: string;
  }) {
    const search = new URLSearchParams();
    if (params?.mode) search.set("mode", params.mode);
    if (params?.hashtag) search.set("hashtag", params.hashtag);
    if (params?.topic) search.set("topic", params.topic);
    if (params?.userId) search.set("userId", params.userId);
    if (params?.station) search.set("station", String(params.station));
    if (params?.brand) search.set("brand", params.brand);
    if (params?.club) search.set("club", params.club);
    const qs = search.toString();
    return request<{ posts: SocialPost[] }>(
      `/api/social/posts${qs ? `?${qs}` : ""}`,
    );
  },

  createPost(body: {
    text: string;
    imageUrl?: string;
    topicIds?: string[];
    stations?: PostStationTag[];
    brandIds?: string[];
    routeId?: string;
    clubKey?: string;
  }) {
    return request<{ post: SocialPost }>("/api/social/posts", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** Araç kulüpleri: üye olunanlar, garaja göre önerilenler, tümü. */
  getClubs(q?: string) {
    const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    return request<{ joined: Club[]; suggested: Club[]; clubs: Club[] }>(`/api/social/clubs${qs}`);
  },

  setClubMembership(clubKey: string, join: boolean) {
    return request<{ joined: boolean; members: number }>("/api/social/clubs", {
      method: "POST",
      body: JSON.stringify({ clubKey, join }),
    });
  },

  /** Paylaşılan rotanın tam planı (haritada açmak için). */
  getPostRoutePlan(postId: string) {
    return request<{ title: string; plan: RoutePlan }>(`/api/social/posts/${postId}/route-plan`);
  },

  /** Paylaşılan rotayı kendi kayıtlı rotalarına ekler. */
  savePostRoute(postId: string) {
    return request<{ routeId: string; saveCount: number }>(`/api/social/posts/${postId}/route-plan`, { method: "POST" });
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
    folder: "social" | "avatars" | "stories" | "news" = "stories",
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
    return request<{ following: boolean; requested?: boolean }>("/api/social/follow", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  logout() {
    return request<{ ok: boolean }>("/api/auth/logout", { method: "POST" });
  },

  async updateProfile(body: {
    name?: string;
    username?: string;
    bio?: string;
    avatarUrl?: string | null;
    currentPassword?: string;
    newPassword?: string;
    isPrivate?: boolean;
  }) {
    const d = await request<{ user: AuthUser; token?: string }>("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(body),
    });
    // Şifre değişince eski oturumlar geçersiz olur; yeni jetonu sakla
    if (d.token) await setToken(d.token);
    return d;
  },

  // --- Hesap ---
  forgotPassword(email: string) {
    return request<{ ok: boolean }>("/api/auth/password/forgot", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  },

  resendVerification() {
    return request<{ ok: boolean; alreadyVerified?: boolean }>("/api/auth/verify-email/resend", {
      method: "POST",
    });
  },

  verifyEmail(token: string) {
    return request<{ ok: boolean; email: string }>("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  },

  resetPassword(token: string, password: string) {
    return request<{ ok: boolean }>("/api/auth/password/reset", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  },

  deleteAccount(password: string) {
    return request<{ ok: boolean }>("/api/auth/account", {
      method: "DELETE",
      body: JSON.stringify({ password }),
    });
  },

  // --- Sosyal: tek gönderi, kaydetme, takip listeleri ---
  getPost(id: string) {
    return request<{ post: SocialPost }>(`/api/social/posts/${encodeURIComponent(id)}`);
  },

  toggleSave(postId: string) {
    return request<{ saved: boolean }>(`/api/social/posts/${postId}/save`, { method: "POST" });
  },

  getFollowRequests() {
    return request<{ requests: FollowRequestItem[] }>("/api/social/follow-requests");
  },

  answerFollowRequest(userId: string, action: "accept" | "decline") {
    return request<{ ok: true }>("/api/social/follow-requests", {
      method: "POST",
      body: JSON.stringify({ userId, action }),
    });
  },

  getFollows(username: string, type: "followers" | "following") {
    return request<{ users: FollowListUser[] }>(
      `/api/social/profile/${encodeURIComponent(username)}/follows?type=${type}`,
    );
  },

  searchTags(q: string, geo?: { lat: number; lng: number } | null) {
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (geo) {
      qs.set("lat", String(geo.lat));
      qs.set("lng", String(geo.lng));
    }
    return request<{ stations: PostStationTag[]; brands: PostBrandTag[] }>(`/api/social/tags?${qs.toString()}`);
  },

  // --- Güvenlik: şikayet & engelleme ---
  report(body: {
    targetType: ReportTarget;
    targetId: string;
    reason: ReportReason;
    details?: string;
    messageText?: string;
  }) {
    return request<{ ok: boolean; duplicate?: boolean }>("/api/social/reports", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  setBlocked(userId: string, block: boolean) {
    return request<{ blocked: boolean }>("/api/social/blocks", {
      method: "POST",
      body: JSON.stringify({ userId, block }),
    });
  },

  getBlocked() {
    return request<{ users: BlockedUser[] }>("/api/social/blocks");
  },

  // --- Bildirimler ---
  getNotifications(before?: string) {
    return request<{ notifications: AppNotification[]; unread: number }>(
      `/api/notifications${before ? `?before=${encodeURIComponent(before)}` : ""}`,
    );
  },

  unreadNotifications() {
    return request<{ unread: number }>("/api/notifications?count=1");
  },

  markNotificationsRead(ids?: string[]) {
    return request<{ ok: boolean }>("/api/notifications", {
      method: "POST",
      body: JSON.stringify(ids ? { ids } : {}),
    });
  },

  // --- İstasyon topluluğu ---
  getStationCommunity(stationId: number) {
    return request<StationCommunity>(`/api/stations/${stationId}/community`);
  },

  reportStationStatus(stationId: number, status: StationStatus, note?: string) {
    return request<{ ok: boolean }>(`/api/stations/${stationId}/reports`, {
      method: "POST",
      body: JSON.stringify({ status, note }),
    });
  },

  addStationComment(stationId: number, body: { text: string; rating?: number; imageUrl?: string }) {
    return request<{ ok: boolean }>(`/api/stations/${stationId}/comments`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  deleteStationComment(commentId: string) {
    return request<{ ok: boolean }>(`/api/stations/comments/${commentId}`, { method: "DELETE" });
  },

  // --- Uçtan uca şifreli DM ---
  registerDmDevice(publicKey: string, label: string) {
    return request<{ device: { id: string; label: string } }>("/api/dm/devices", {
      method: "POST",
      body: JSON.stringify({ publicKey, label }),
    });
  },

  getDmDevices(userIds?: string[]) {
    return request<{ devices: DmDevice[] }>(
      `/api/dm/devices${userIds?.length ? `?userIds=${userIds.join(",")}` : ""}`,
    );
  },

  revokeDmDevice(id: string) {
    return request<{ ok: boolean }>(`/api/dm/devices/${id}`, { method: "DELETE" });
  },

  getConversations() {
    return request<{ conversations: DmConversation[]; unread: number }>("/api/dm/conversations");
  },

  openConversation(userId: string) {
    return request<{ id: string }>("/api/dm/conversations", {
      method: "POST",
      body: JSON.stringify({ userId }),
    });
  },

  getDmMessages(conversationId: string, deviceId: string, opts?: { after?: string; before?: string }) {
    const qs = new URLSearchParams({ deviceId });
    if (opts?.after) qs.set("after", opts.after);
    if (opts?.before) qs.set("before", opts.before);
    return request<{
      other: SocialUser | null;
      otherLastReadAt: string | null;
      messages: DmRawMessage[];
      calls?: CallLog[];
    }>(`/api/dm/conversations/${conversationId}/messages?${qs.toString()}`);
  },

  /** 409 + stale durumunda hata mesajıyla birlikte `stale` bilgisini döndürür. */
  async sendDmMessage(conversationId: string, deviceId: string, envelopes: DmEnvelope[]) {
    const token = await getToken();
    const res = await fetch(`${apiBaseUrl}/api/dm/conversations/${conversationId}/messages`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ deviceId, envelopes }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      createdAt?: string;
      error?: string;
      stale?: boolean;
    };
    return { ok: res.ok, status: res.status, ...data };
  },

  // --- Sesli arama (sinyal; medya eşler arası) ---
  callIce() {
    return request<{ iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }>; relay: boolean }>(
      "/api/calls/ice",
    );
  },

  startCall(body: { calleeId: string; deviceId: string; offers: DmEnvelope[] }) {
    return rawJson<{ id: string }>("/api/calls", { method: "POST", body: JSON.stringify(body) });
  },

  callSignal(callId: string, body: Record<string, unknown>) {
    return rawJson<{ ok?: boolean }>(`/api/calls/${callId}/signal`, { method: "POST", body: JSON.stringify(body) });
  },

  registerVoipToken(token: string, deviceId: string | null) {
    return rawJson<{ ok?: boolean }>("/api/push/voip", {
      method: "POST",
      body: JSON.stringify({ token, ...(deviceId ? { deviceId } : {}), env: "production" }),
    });
  },

  unregisterVoipToken(token: string) {
    return rawJson<{ ok?: boolean }>("/api/push/voip", { method: "DELETE", body: JSON.stringify({ token }) });
  },

  endCall(callId: string, reason: string) {
    return rawJson<{ ok?: boolean }>(`/api/calls/${callId}/end`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }).catch(() => undefined);
  },

  pollCalls(deviceId: string, after: number, signal: AbortSignal) {
    return rawJson<{
      cursor: number;
      signals: Array<{
        id: number;
        callId: string;
        kind: string;
        fromDeviceId: string | null;
        senderPublicKey: string | null;
        nonce: string | null;
        ciphertext: string | null;
        meta: Record<string, unknown> | null;
      }>;
    }>(`/api/calls/poll?deviceId=${encodeURIComponent(deviceId)}&after=${after}`, { signal });
  },

  markConversationRead(conversationId: string) {
    return request<{ ok: boolean }>(`/api/dm/conversations/${conversationId}/read`, { method: "POST" });
  },

  deleteDmMessage(id: string) {
    return request<{ ok: boolean }>(`/api/dm/messages/${id}`, { method: "DELETE" });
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
    strategy?: RouteStrategy;
    socketFilter?: SocketFilter;
    via?: RouteViaItem[];
    fill?: boolean;
    catalogId?: string;
  }) {
    return request<RoutePlan>("/api/route/plan", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** Rota koridorundaki istasyonlar (durak değiştirme / ekleme). */
  routeStations(body: {
    coords: [number, number][];
    aroundKm?: number;
    windowKm?: number;
    q?: string;
    socketFilter?: SocketFilter;
    exclude?: number[];
    limit?: number;
  }) {
    return request<{ stations: CorridorStation[] }>("/api/route/stations", {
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
    routeStrategy?: RouteStrategy;
    socketFilter?: SocketFilter;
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
