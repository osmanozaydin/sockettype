import { apiRequest as request } from "./client";

/**
 * Web admin panelinin kullandığı /api/admin/* uçlarının mobil istemcisi.
 * Sunucu her istekte requireAdmin() ile yetkiyi tekrar doğrular.
 */

export type Restrictions = {
  banned: boolean;
  bannedUntil: string | null;
  postBanUntil: string | null;
  commentBanUntil: string | null;
  followBanUntil: string | null;
  dmBanUntil: string | null;
};

export type AdminUserRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
  _count: { vehicles: number; favorites: number; favoriteBrands: number; savedRoutes: number };
};

export type ReportStatus = "open" | "resolved" | "dismissed" | "all";

export type ReportGroup = {
  key: string;
  targetType: string;
  targetId: string;
  contentExists: boolean;
  snapshot: { text?: string | null; imageUrl?: string | null; [k: string]: unknown } | null;
  status: string;
  resolution: string | null;
  lastAt: string;
  reasons: string[];
  reports: {
    id: string;
    reason: string;
    details: string | null;
    status: string;
    createdAt: string;
    reporter: { id: string; name: string; username: string };
  }[];
  targetUser: {
    id: string;
    name: string;
    username: string;
    email: string;
    avatarUrl: string | null;
    role: string;
    banReason: string | null;
    reportCount: number;
    postCount: number;
    restrictions: Restrictions;
  } | null;
};

type SocialUserLite = { id: string; name: string; username: string; email: string; bannedAt: string | null };

export type AdminPostRow = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  user: SocialUserLite;
};

export type AdminStoryRow = {
  id: string;
  text: string | null;
  imageUrl: string;
  createdAt: string;
  user: SocialUserLite;
};

export type AdminSocialUserRow = {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: string;
  bannedAt: string | null;
  banReason: string | null;
  restrictions: Restrictions;
  _count: { posts: number; stories: number; followers: number };
};

export type AdminArticle = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  coverImage: string | null;
  published: boolean;
  publishedAt: string | null;
};

export type AdminLlmLog = {
  id: string;
  provider: string;
  kind: string;
  model: string;
  status: string;
  durationMs: number;
  error: string | null;
  createdAt: string;
  user: { email: string; name: string } | null;
  requestJson: string;
  responseJson: string | null;
};

export type AdminRouteRow = {
  id: string;
  title: string;
  originLabel: string;
  destinationLabel: string;
  createdAt: string;
  user: { email: string; name: string };
};

export type AdminFavorites = {
  stationFavorites: { id: string; stationId: number; user: { name: string; email: string }; createdAt: string }[];
  brandFavorites: { id: string; brand: { name: string }; user: { name: string; email: string }; createdAt: string }[];
};

export type AdminAppSettings = {
  site: { title: string; supportEmail: string; maintenanceMode: boolean };
  mobile: {
    minAppVersion: string;
    forceUpdate: boolean;
    routeUsesFavoriteBrands: boolean;
    showBrandFallbackPrompt: boolean;
  };
  llm: {
    enabled: boolean;
    chatModel: string;
    layaModel: string;
    useLayaGate: boolean;
    useDeepSeekTools: boolean;
    maxToolRounds: number;
  };
};

const json = (body: unknown, method = "POST"): RequestInit => ({ method, body: JSON.stringify(body) });

export const adminApi = {
  users: () => request<{ users: AdminUserRow[] }>("/api/admin/users"),
  setRole: (userId: string, role: "USER" | "ADMIN") => request<{ ok?: boolean }>("/api/admin/users", json({ userId, role }, "PATCH")),

  reports: (status: ReportStatus) =>
    request<{ groups: ReportGroup[]; counts: Record<string, number> }>(`/api/admin/reports?status=${status}`),
  resolveReports: (body: Record<string, unknown>) =>
    request<{ resolution?: string }>("/api/admin/reports", json(body)),

  moderate: (body: Record<string, unknown>) => request<{ ok?: boolean }>("/api/admin/moderation", json(body)),

  socialPosts: () => request<{ posts: AdminPostRow[] }>("/api/admin/social?tab=posts"),
  socialStories: () => request<{ stories: AdminStoryRow[] }>("/api/admin/social?tab=stories"),
  socialUsers: () => request<{ users: AdminSocialUserRow[] }>("/api/admin/social?tab=users"),
  socialAction: (body: Record<string, unknown>) => request<{ ok?: boolean }>("/api/admin/social", json(body)),

  news: () => request<{ articles: AdminArticle[] }>("/api/admin/news"),
  createNews: (body: { title: string; summary: string; content: string; coverImage: string; published: boolean }) =>
    request<{ article?: AdminArticle }>("/api/admin/news", json(body)),
  setNewsPublished: (id: string, published: boolean) =>
    request<{ ok?: boolean }>("/api/admin/news", json({ id, published }, "PATCH")),
  deleteNews: (id: string) => request<{ ok?: boolean }>(`/api/admin/news?id=${encodeURIComponent(id)}`, { method: "DELETE" }),

  brands: () => request<{ brands: { id: string; name: string; favoriteCount: number }[] }>("/api/admin/brands"),
  syncBrands: () => request<{ total: number }>("/api/admin/brands", json({ action: "sync" })),

  routes: () => request<{ routes: AdminRouteRow[] }>("/api/admin/routes"),
  favorites: () => request<AdminFavorites>("/api/admin/favorites"),

  llmLogs: (kind = "", limit?: number) => {
    const qs = new URLSearchParams();
    if (kind) qs.set("kind", kind);
    if (limit) qs.set("limit", String(limit));
    const q = qs.toString();
    return request<{ logs: AdminLlmLog[] }>(`/api/admin/llm-logs${q ? `?${q}` : ""}`);
  },

  settings: () => request<{ settings: AdminAppSettings }>("/api/admin/settings"),
  saveSettings: (settings: AdminAppSettings) =>
    request<{ settings: AdminAppSettings }>("/api/admin/settings", json(settings, "PATCH")),
};
