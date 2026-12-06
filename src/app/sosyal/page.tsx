"use client";

import Link from "next/link";
import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AuthModal } from "@/components/AuthModal";
import { PlatformHeader } from "@/components/PlatformHeader";
import {
  Car,
  ChevronDown,
  Flame,
  Hash,
  Heart,
  ImagePlus,
  Loader2,
  Map as MapIcon,
  MapPin,
  Route as RouteIcon,
  Plus,
  RefreshCw,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { Segmented } from "@/components/ui/Sheet";
import { CommentsSheet } from "@/components/social/CommentsSheet";
import { PostCard } from "@/components/social/PostCard";
import { StoryEditor } from "@/components/social/StoryEditor";
import { StoryViewer } from "@/components/social/StoryViewer";
import { SocialSearch } from "@/components/social/SocialSearch";
import { SocialNavButtons } from "@/components/social/SocialNavButtons";
import { TagChips, TagPicker, type BrandTag, type StationTag } from "@/components/social/TagPicker";
import { RouteChip, RoutePicker, toAttachment, type RouteAttachment } from "@/components/social/RouteShare";
import { ClubBar, ClubsSheet, fetchClubs, setClubMembership, type Club } from "@/components/social/Clubs";
import { AccountNotices } from "@/components/account/AccountNotices";
import {
  uploadFile,
  type PostItem,
  type StoryGroup,
} from "@/components/social/types";
import type { AuthUser, SavedRouteSummary } from "@/lib/types";
import { ensureDevice } from "@/lib/e2e";

type Discover = {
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
    likeCount: number;
    commentCount: number;
    user: { username: string; name: string; avatarUrl: string | null };
  }>;
};

type Filter = { query: string; label: string } | null;

async function fetchPosts(query: string) {
  try {
    const res = await fetch(`/api/social/posts?${query}`);
    const d = await res.json();
    if (!res.ok) throw new Error(d.error ?? "Akış yüklenemedi");
    return { posts: (d.posts ?? []) as PostItem[], error: null };
  } catch (e) {
    return { posts: [] as PostItem[], error: e instanceof Error ? e.message : "Akış yüklenemedi" };
  }
}

async function fetchMeta() {
  const [me, storyData, disc] = await Promise.all([
    fetch("/api/auth/me").then((r) => r.json()).catch(() => ({ user: null })),
    fetch("/api/social/stories").then((r) => r.json()).catch(() => ({ groups: [] })),
    fetch("/api/social/discover").then((r) => r.json()).catch(() => null),
  ]);
  return {
    user: (me.user ?? null) as AuthUser | null,
    stories: (storyData.groups ?? []) as StoryGroup[],
    discover: disc as Discover | null,
  };
}

export default function SosyalPage() {
  return (
    <Suspense fallback={null}>
      <SosyalView />
    </Suspense>
  );
}

function SosyalView() {
  const [tab, setTab] = useState<"feed" | "discover" | "topics">("feed");
  const searchParams = useSearchParams();
  const [scope, setScope] = useState<"all" | "following" | "clubs" | "routes">(() =>
    searchParams.get("tab") === "routes" ? "routes" : searchParams.get("club") || searchParams.get("tab") === "clubs" ? "clubs" : "all",
  );
  const [filter, setFilter] = useState<Filter>(() => {
    // /sosyal?hashtag=… ya da ?topic=… ile gelindiyse filtreyi uygula
    const tag = searchParams.get("hashtag");
    const topic = searchParams.get("topic");
    const station = searchParams.get("station");
    const brand = searchParams.get("brand");
    if (tag) return { query: `hashtag=${encodeURIComponent(tag)}`, label: `#${tag}` };
    if (topic) return { query: `topic=${encodeURIComponent(topic)}`, label: topic };
    if (station) {
      return {
        query: `station=${encodeURIComponent(station)}`,
        label: searchParams.get("label") ?? "İstasyon gönderileri",
      };
    }
    if (brand) {
      return { query: `brand=${encodeURIComponent(brand)}`, label: searchParams.get("label") ?? "Firma gönderileri" };
    }
    return null;
  });
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loadedQuery, setLoadedQuery] = useState("");
  const [stories, setStories] = useState<StoryGroup[]>([]);
  const [discover, setDiscover] = useState<Discover | null>(null);
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [topicId, setTopicId] = useState("");
  const [tagStations, setTagStations] = useState<StationTag[]>([]);
  const [tagBrands, setTagBrands] = useState<BrandTag[]>([]);
  const [tagPicker, setTagPicker] = useState(false);
  const [shareRoute, setShareRoute] = useState<RouteAttachment | null>(null);
  const [activeClub, setActiveClub] = useState<string | null>(() => searchParams.get("club"));
  const [clubs, setClubs] = useState<{ joined: Club[]; suggested: Club[] } | null>(null);
  const [clubsOpen, setClubsOpen] = useState(false);
  const [postClub, setPostClub] = useState("");
  const [routePicker, setRoutePicker] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);
  const [storyEditor, setStoryEditor] = useState(false);
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"post" | "image" | "story" | null>(null);
  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const searching = search.trim().length > 0;

  const applyMeta = useCallback((m: Awaited<ReturnType<typeof fetchMeta>>) => {
    setUser(m.user);
    setStories(m.stories);
    setDiscover(m.discover);
  }, []);

  const postQuery =
    filter?.query ??
    (scope === "clubs" && activeClub ? `club=${encodeURIComponent(activeClub)}` : `mode=${scope === "all" ? "feed" : scope}`);
  // Kulüp akışında belirli bir kulüp seçiliyse yeni gönderi varsayılan olarak o kulübe gider
  const composerClub = postClub === "__none" ? "" : postClub || (scope === "clubs" && activeClub && clubs?.joined.some((c) => c.key === activeClub) ? activeClub : "");
  const loadingPosts = loadedQuery !== postQuery;

  const reloadPosts = useCallback((query: string) => {
    setLoadedQuery("");
    void fetchPosts(query).then((r) => {
      setPosts(r.posts);
      setLoadError(r.error);
      setLoadedQuery(query);
    });
  }, []);

  const refreshMeta = useCallback(() => fetchMeta().then(applyMeta), [applyMeta]);

  useEffect(() => {
    let cancelled = false;
    void fetchMeta().then((m) => {
      if (!cancelled) applyMeta(m);
    });
    return () => {
      cancelled = true;
    };
  }, [applyMeta]);

  useEffect(() => {
    let cancelled = false;
    void fetchPosts(postQuery).then((r) => {
      if (cancelled) return;
      setPosts(r.posts);
      setLoadError(r.error);
      setLoadedQuery(postQuery);
    });
    return () => {
      cancelled = true;
    };
  }, [postQuery]);

  const userId = user?.id;

  const reloadClubs = useCallback(() => {
    void fetchClubs()
      .then((d) => setClubs({ joined: d.joined, suggested: d.suggested }))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void fetchClubs()
      .then((d) => !cancelled && setClubs({ joined: d.joined, suggested: d.suggested }))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const showClubIntro = !filter && scope === "clubs" && (!user || !clubs || !clubs.joined.length);

  async function quickJoin(club: Club) {
    try {
      await setClubMembership(club.key, true);
      reloadClubs();
      setActiveClub(club.key);
      reloadPosts(`club=${encodeURIComponent(club.key)}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Katılınamadı");
    }
  }

  // Kayıtlı rotalardan “Paylaş” ile gelindiyse (/sosyal?shareRoute=ID) rotayı oluşturucuya ekle
  const shareRouteId = searchParams.get("shareRoute");
  useEffect(() => {
    if (!userId || !shareRouteId) return;
    let cancelled = false;
    void fetch("/api/saved-routes")
      .then((r) => (r.ok ? r.json() : { routes: [] }))
      .then((d: { routes?: SavedRouteSummary[] }) => {
        const found = d.routes?.find((r) => r.id === shareRouteId);
        if (!cancelled && found) setShareRoute(toAttachment(found));
        window.history.replaceState(null, "", "/sosyal");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, shareRouteId]);

  // Başkaları sana şifreli mesaj gönderebilsin diye bu tarayıcıyı cihaz olarak kaydet
  useEffect(() => {
    if (userId) void ensureDevice(userId).catch(() => undefined);
  }, [userId]);

  function requireAuth() {
    setAuthOpen(true);
  }

  async function createPost(e: FormEvent) {
    e.preventDefault();
    if (!user) return requireAuth();
    if (!text.trim() && !imageUrl && !shareRoute) return;
    setMessage(null);
    setBusy("post");
    try {
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          imageUrl,
          topicIds: topicId ? [topicId] : [],
          stations: tagStations,
          brandIds: tagBrands.map((b) => b.id),
          routeId: shareRoute?.id,
          clubKey: composerClub || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Paylaşılamadı");
      setText("");
      setImageUrl("");
      setTopicId("");
      setTagStations([]);
      setTagBrands([]);
      setShareRoute(null);
      setPostClub("");
      setFilter(null);
      setPosts((prev) => [data.post, ...prev.filter((p) => p.id !== data.post.id)]);
      void refreshMeta();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Paylaşılamadı");
    } finally {
      setBusy(null);
    }
  }

  async function toggleLike(post: PostItem) {
    if (!user) return requireAuth();
    const res = await fetch(`/api/social/posts/${post.id}/like`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error ?? "Beğenilemedi");
      return;
    }
    setPosts((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, likedByMe: data.liked, likeCount: data.likeCount } : p,
      ),
    );
  }

  function applyFilter(query: string) {
    const params = new URLSearchParams(query);
    const tag = params.get("hashtag");
    const topic = params.get("topic");
    const station = params.get("station");
    const brand = params.get("brand");
    const club = params.get("club");
    const all = posts;
    const label = club
      ? `${all.find((p) => p.club?.key === club)?.club?.name ?? "Kulüp"} kulübü`
      : tag
      ? `#${tag}`
      : station
        ? (all.flatMap((p) => p.stations ?? []).find((s) => String(s.id) === station)?.name ?? "İstasyon")
        : brand
          ? (all.flatMap((p) => p.brands ?? []).find((b) => b.id === brand)?.name ?? "Firma")
          : (discover?.topics.find((t) => t.slug === topic)?.name ?? topic ?? "");
    setFilter({ query, label });
    setTab("feed");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const me = user ? (user.username ?? user.id) : null;

  return (
    <div className="relative min-h-dvh dock-clear">
      <PlatformHeader
        mobileAction={
          !user ? (
            <button type="button" onClick={requireAuth} className="btn btn-social btn-sm">
              Giriş
            </button>
          ) : (
            <Link href={`/sosyal/u/${me}`} aria-label="Profilim">
              <Avatar name={user.name} src={user.avatarUrl} size={34} />
            </Link>
          )
        }
      />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-20 pt-6 md:px-6 md:pt-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0">
          <div className="flex items-end justify-between gap-3 px-1">
            <div>
              <p className="eyebrow">Topluluk</p>
              <h1 className="font-display mt-2 text-[32px] leading-none md:text-[40px]">
                ST <span className="text-[var(--pink)]">Sosyal</span>
              </h1>
            </div>
            <SocialNavButtons signedIn={Boolean(user)} unread={user?.unreadNotifications ?? 0} />
          </div>
          <AccountNotices user={user} className="mt-4" />

          {/* Hikayeler */}
          <div className="no-scrollbar -mx-4 mt-5 flex gap-3.5 overflow-x-auto px-5 pb-2 md:mx-0 md:px-1">
            <button
              type="button"
              className="flex w-[66px] shrink-0 flex-col items-center gap-1.5"
              onClick={() => (user ? setStoryEditor(true) : requireAuth())}
            >
              <span className="relative grid h-[62px] w-[62px] place-items-center rounded-full border border-dashed border-[var(--line-3)] bg-[var(--bg-sunken)] transition hover:border-[var(--pink)]">
                {user ? <Avatar name={user.name} src={user.avatarUrl} size={50} /> : null}
                <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-[var(--bg)] bg-[var(--pink)] text-white">
                  <Plus size={13} strokeWidth={3} />
                </span>
              </span>
              <span className="text-[11px] font-medium text-[var(--muted)]">Hikayen</span>
            </button>
            {stories.map((group, i) => (
              <button
                key={group.user.id}
                type="button"
                onClick={() => setViewer(i)}
                className="flex w-[66px] shrink-0 flex-col items-center gap-1.5"
              >
                <span className="h-[62px] w-[62px] rounded-full bg-[var(--pink)] p-[2px]">
                  <span className="block h-full w-full overflow-hidden rounded-full border-[3px] border-[var(--bg)] bg-[var(--surface-2)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        group.user.avatarUrl ||
                        (group.stories[0].mediaType === "video"
                          ? "/favicon.png"
                          : group.stories[0].imageUrl)
                      }
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  </span>
                </span>
                <span className="w-full truncate text-center text-[11px] font-medium text-[var(--ink-2)]">
                  {group.user.username}
                </span>
              </button>
            ))}
          </div>

          <div className="search-wrap mt-4">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kişi, gönderi ya da #etiket ara"
              className="field"
              aria-label="ST Sosyal'de ara"
              enterKeyHint="search"
            />
            {searching ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-[var(--faint)] hover:text-[var(--ink)]"
                aria-label="Aramayı temizle"
              >
                <X size={15} />
              </button>
            ) : null}
          </div>

          {searching ? (
            <SocialSearch
              query={search}
              viewerId={user?.id ?? null}
              onRequireAuth={requireAuth}
              onComments={(p) => setCommentsFor(p.id)}
              onTag={(q) => {
                setSearch("");
                applyFilter(q);
              }}
            />
          ) : null}

          <Segmented
            className={searching ? "hidden" : "mt-4"}
            value={tab}
            onChange={setTab}
            items={[
              { id: "feed", label: "Akış" },
              { id: "discover", label: "Keşfet" },
              { id: "topics", label: "Konular" },
            ]}
          />

          {message ? (
            <p className="notice notice-error mt-4 flex items-start justify-between gap-3">
              <span>{message}</span>
              <button type="button" onClick={() => setMessage(null)} aria-label="Kapat">
                <X size={14} />
              </button>
            </p>
          ) : null}

          {!searching && tab === "feed" ? (
            <>
              <form onSubmit={createPost} className="panel mt-4 p-4">
                <div className="flex gap-3">
                  {user ? (
                    <Avatar name={user.name} src={user.avatarUrl} size={38} />
                  ) : (
                    <span className="h-[38px] w-[38px] shrink-0 rounded-full bg-[var(--bg-sunken)]" />
                  )}
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onFocus={() => {
                      if (!user) requireAuth();
                    }}
                    maxLength={2200}
                    placeholder="Yolda neler oluyor? #hashtag ekleyebilirsin"
                    rows={2}
                    className="min-h-[48px] flex-1 resize-none bg-transparent pt-2 text-[15px] leading-relaxed outline-none placeholder:text-[var(--faint)]"
                  />
                </div>
                {imageUrl ? (
                  <div className="relative mt-3 w-fit sm:ml-[50px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imageUrl}
                      alt=""
                      className="max-h-56 rounded-[10px] border border-[var(--line)] object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white backdrop-blur"
                      aria-label="Görseli kaldır"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : null}
                <TagChips
                  stations={tagStations}
                  brands={tagBrands}
                  onRemoveStation={(id) => setTagStations((x) => x.filter((s) => s.id !== id))}
                  onRemoveBrand={(id) => setTagBrands((x) => x.filter((b) => b.id !== id))}
                />
                {shareRoute ? <RouteChip route={shareRoute} onRemove={() => setShareRoute(null)} /> : null}
                <div className="mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3 sm:ml-[50px]">
                  <label
                    className="btn btn-quiet btn-sm btn-icon cursor-pointer text-[var(--pink)]"
                    aria-label="Görsel ekle"
                    title="Görsel ekle"
                    onClick={(e) => {
                      if (!user) {
                        e.preventDefault();
                        requireAuth();
                      }
                    }}
                  >
                    {busy === "image" ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <ImagePlus size={17} />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        setBusy("image");
                        void uploadFile(file, "social")
                          .then(setImageUrl)
                          .catch((err) =>
                            setMessage(err instanceof Error ? err.message : "Yükleme başarısız"),
                          )
                          .finally(() => setBusy(null));
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm btn-icon text-[var(--pink)]"
                    aria-label="İstasyon ya da firma etiketle"
                    title="İstasyon / firma etiketle"
                    onClick={() => (user ? setTagPicker(true) : requireAuth())}
                  >
                    <MapPin size={17} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-quiet btn-sm btn-icon text-[var(--pink)]"
                    aria-label="Rota paylaş"
                    title="Kayıtlı rotanı paylaş"
                    onClick={() => (user ? setRoutePicker(true) : requireAuth())}
                  >
                    <RouteIcon size={17} />
                  </button>
                  <label className="chip relative min-w-0 cursor-pointer pr-8">
                    <Hash size={13} />
                    <span className="truncate">
                      {(discover?.topics ?? []).find((t) => t.id === topicId)?.name ?? "Konu"}
                    </span>
                    <ChevronDown size={13} className="absolute right-3" />
                    <select
                      value={topicId}
                      onChange={(e) => setTopicId(e.target.value)}
                      className="absolute inset-0 cursor-pointer opacity-0"
                      aria-label="Konu seç"
                    >
                      <option value="">Konu seç (opsiyonel)</option>
                      {(discover?.topics ?? []).map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {clubs?.joined.length ? (
                    <label className="chip relative min-w-0 cursor-pointer pr-8" data-active={Boolean(composerClub)}>
                      <Car size={13} />
                      <span className="max-w-[9rem] truncate">
                        {clubs.joined.find((c) => c.key === composerClub)?.name ?? "Kulüp"}
                      </span>
                      <ChevronDown size={13} className="absolute right-3" />
                      <select
                        value={composerClub}
                        onChange={(e) => setPostClub(e.target.value || (scope === "clubs" && activeClub ? "__none" : ""))}
                        className="absolute inset-0 cursor-pointer opacity-0"
                        aria-label="Kulübe paylaş"
                      >
                        <option value="">Kulübe paylaşma</option>
                        {clubs.joined.map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                  <button
                    type="submit"
                    disabled={(!text.trim() && !imageUrl && !shareRoute) || busy !== null}
                    className="btn btn-social btn-sm ml-auto"
                  >
                    {busy === "post" ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    Paylaş
                  </button>
                </div>
              </form>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {filter ? (
                  <span className="chip" data-active="true">
                    {filter.label}
                    <button
                      type="button"
                      onClick={() => setFilter(null)}
                      aria-label="Filtreyi kaldır"
                      className="-mr-1 grid h-5 w-5 place-items-center"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ) : (
                  <Segmented
                    value={scope}
                    onChange={setScope}
                    items={[
                      { id: "all", label: "Herkes" },
                      ...(user ? [{ id: "following" as const, label: "Takip ettiklerim" }] : []),
                      { id: "clubs", label: "Kulüpler" },
                      { id: "routes", label: "Rotalar" },
                    ]}
                  />
                )}
                <button
                  type="button"
                  onClick={() => reloadPosts(postQuery)}
                  className="btn btn-quiet btn-sm btn-icon ml-auto"
                  aria-label="Yenile"
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              {!filter && scope === "clubs" && user && clubs?.joined.length ? (
                <div className="mt-3">
                  <ClubBar
                    joined={clubs.joined}
                    active={activeClub}
                    onSelect={setActiveClub}
                    onManage={() => setClubsOpen(true)}
                  />
                </div>
              ) : null}

              <div className="mt-3 space-y-3">
                {showClubIntro ? (
                  <div className="panel px-5 py-8 text-center">
                    <span className="tile mx-auto" style={{ ["--tone" as string]: "var(--c-blue, var(--accent))" }}>
                      <Car size={16} />
                    </span>
                    <p className="mt-3 font-semibold">Araç kulüplerine katıl</p>
                    <p className="mx-auto mt-1 max-w-sm text-sm text-[var(--muted)]">
                      Aynı aracı kullananlarla gerçek menzil, kış performansı ve şarj deneyimlerini paylaş.
                    </p>
                    {user && clubs?.suggested.length ? (
                      <div className="mx-auto mt-4 flex max-w-sm flex-col gap-2">
                        {clubs.suggested.map((c) => (
                          <button key={c.key} type="button" onClick={() => void quickJoin(c)} className="btn btn-social btn-sm">
                            <Car size={14} />
                            {c.name} kulübüne katıl
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => (user ? setClubsOpen(true) : requireAuth())}
                      className="btn btn-ghost btn-sm mt-3"
                    >
                      Tüm kulüpleri gör
                    </button>
                  </div>
                ) : null}
                {showClubIntro ? null : loadingPosts ? (
                  <>
                    <div className="skeleton h-40 rounded-[14px]" />
                    <div className="skeleton h-40 rounded-[14px]" />
                  </>
                ) : loadError ? (
                  <div className="panel px-6 py-10 text-center">
                    <p className="text-sm text-[var(--bad)]">{loadError}</p>
                    <button
                      type="button"
                      onClick={() => reloadPosts(postQuery)}
                      className="btn btn-ghost btn-sm mt-4"
                    >
                      Tekrar dene
                    </button>
                  </div>
                ) : posts.length === 0 ? (
                  <div className="panel flex flex-col items-center px-6 py-14 text-center">
                    <span className="tile" style={{ ["--tone" as string]: "var(--c-rose)" }}>
                      <Users size={16} />
                    </span>
                    <p className="mt-3 font-semibold">
                      {filter
                        ? "Bu filtrede gönderi yok"
                        : scope === "following"
                          ? "Takip ettiklerinden henüz gönderi yok"
                          : scope === "routes"
                            ? "Henüz paylaşılan rota yok"
                          : scope === "clubs"
                            ? "Kulüplerinde henüz gönderi yok"
                          : "Akış şimdilik sessiz"}
                    </p>
                    <p className="mt-1 text-sm text-[var(--muted)]">
                      {scope === "following" && !filter
                        ? "Keşfet’ten sürücüleri bulup takip edebilirsin."
                        : "İlk paylaşımı sen yap."}
                    </p>
                  </div>
                ) : (
                  posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      viewerId={user?.id ?? null}
                      onLike={(p) => void toggleLike(p)}
                      onComments={(p) => setCommentsFor(p.id)}
                      onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                      onTag={applyFilter}
                      onBlocked={(uid) => {
                        setPosts((prev) => prev.filter((p) => p.user.id !== uid));
                        void refreshMeta();
                      }}
                      onRequireAuth={requireAuth}
                    />
                  ))
                )}
              </div>
            </>
          ) : null}

          {!searching && tab === "discover" ? (
            <div className="mt-5 space-y-4">
              <div className="panel overflow-hidden">
                <div className="card-head">
                  <h3 className="flex items-center gap-2">
                    <Flame size={15} className="text-[var(--pink)]" />
                    Gündemdeki etiketler
                  </h3>
                  <span className="eyebrow">7 gün</span>
                </div>
                <div className="flex flex-wrap gap-2 p-4">
                  {(discover?.hashtags ?? []).map((h) => (
                    <button
                      key={h.tag}
                      type="button"
                      className="chip"
                      onClick={() => applyFilter(`hashtag=${encodeURIComponent(h.tag)}`)}
                    >
                      <span className="text-[var(--pink)]">#</span>
                      {h.tag}
                      <span className="num text-[var(--faint)]">{h.count}</span>
                    </button>
                  ))}
                  {(discover?.hashtags ?? []).length === 0 && (
                    <p className="text-sm text-[var(--muted)]">
                      Son 7 günde etiket kullanılmadı. Gönderine #etiket ekleyerek başlat.
                    </p>
                  )}
                </div>
              </div>
              <div className="panel overflow-hidden">
                <div className="card-head">
                  <h3>Öne çıkanlar</h3>
                  <span className="eyebrow">Beğeniye göre</span>
                </div>
                {(discover?.trending ?? []).length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-[var(--muted)]">
                    Bu hafta henüz gönderi yok.
                  </p>
                ) : (
                  (discover?.trending ?? []).map((item, i) => (
                    <Link
                      key={item.id}
                      href={`/sosyal/u/${item.user.username}`}
                      className="flow-row group items-start"
                    >
                      <span className="mono w-5 shrink-0 pt-0.5 text-[12px] text-[var(--faint)]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium text-[var(--muted)]">
                          @{item.user.username}
                        </span>
                        <span className="mt-1 line-clamp-3 block text-[14px] leading-relaxed">
                          {item.text || "Görsel paylaşım"}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1 text-xs text-[var(--pink)]">
                        <Heart size={12} fill="currentColor" />
                        <span className="num">{item.likeCount}</span>
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          ) : null}

          {!searching && tab === "topics" ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {(discover?.topics ?? []).map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  className="panel p-4 text-left transition hover:border-[var(--line-3)]"
                  onClick={() => applyFilter(`topic=${encodeURIComponent(topic.slug)}`)}
                >
                  <span className="tile" style={{ ["--tone" as string]: "var(--c-rose)" }}>
                    <Hash size={16} />
                  </span>
                  <p className="mt-3 text-[15px] font-semibold tracking-tight">{topic.name}</p>
                  <p className="mt-1 line-clamp-2 text-[13px] text-[var(--muted)]">
                    {topic.description}
                  </p>
                  <p className="eyebrow mt-3">{topic.postCount} gönderi</p>
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <aside className="hidden space-y-4 lg:block">
          <div className="panel sticky top-24 overflow-hidden p-5">
            {user ? (
              <div>
                <Avatar name={user.name} src={user.avatarUrl} size={52} />
                <p className="mt-3 text-[16px] font-semibold">{user.name}</p>
                <p className="text-sm text-[var(--muted)]">@{user.username ?? "profil"}</p>
                <Link href={`/sosyal/u/${me}`} className="btn btn-ghost btn-sm mt-4 w-full">
                  Profilimi gör
                </Link>
              </div>
            ) : (
              <div>
                <p className="font-display text-[20px] leading-tight">Topluluğa katıl</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
                  Paylaş, takip et, 24 saatlik hikayeler at.
                </p>
                <button type="button" onClick={requireAuth} className="btn btn-social mt-5 w-full">
                  Giriş yap
                </button>
              </div>
            )}

            {(discover?.hashtags ?? []).length > 0 && (
              <div className="mt-6 border-t border-[var(--line)] pt-5">
                <p className="eyebrow">Trend</p>
                <div className="mt-3 space-y-1">
                  {(discover?.hashtags ?? []).slice(0, 5).map((h) => (
                    <button
                      key={h.tag}
                      type="button"
                      onClick={() => applyFilter(`hashtag=${encodeURIComponent(h.tag)}`)}
                      className="flex w-full items-center justify-between rounded-[7px] px-2 py-2 text-left text-sm transition hover:bg-[var(--surface-hover)]"
                    >
                      <span className="font-medium">#{h.tag}</span>
                      <span className="num text-xs text-[var(--faint)]">{h.count}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Link href="/map" className="btn btn-quiet btn-sm mt-4 w-full">
              <MapIcon size={15} />
              Haritaya dön
            </Link>
          </div>
        </aside>
      </main>

      {storyEditor && user ? (
        <StoryEditor
          me={{ name: user.name, avatarUrl: user.avatarUrl ?? null }}
          onClose={() => setStoryEditor(false)}
          onShared={() => {
            setStoryEditor(false);
            void refreshMeta();
          }}
        />
      ) : null}

      {viewer !== null && stories.length > 0 ? (
        <StoryViewer
          groups={stories}
          startIndex={viewer}
          onClose={() => setViewer(null)}
          meId={user?.id}
          onChanged={() => void refreshMeta()}
        />
      ) : null}

      <RoutePicker open={routePicker} onClose={() => setRoutePicker(false)} onPick={setShareRoute} />
      <TagPicker
        open={tagPicker}
        onClose={() => setTagPicker(false)}
        stations={tagStations}
        brands={tagBrands}
        onChange={(n) => {
          setTagStations(n.stations);
          setTagBrands(n.brands);
        }}
      />

      <CommentsSheet
        postId={commentsFor}
        canComment={Boolean(user)}
        onClose={() => setCommentsFor(null)}
        onRequireAuth={() => {
          setCommentsFor(null);
          requireAuth();
        }}
        onCountChange={(id, count) =>
          setPosts((prev) =>
            prev.map((p) => (p.id === id ? { ...p, commentCount: count } : p)),
          )
        }
      />

      <ClubsSheet
        open={clubsOpen}
        onClose={() => setClubsOpen(false)}
        onChanged={reloadClubs}
        onOpenClub={(key) => {
          setFilter(null);
          setScope("clubs");
          setActiveClub(key);
        }}
      />
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onSuccess={(u) => {
          setUser(u);
          void refreshMeta();
          reloadPosts(postQuery);
        }}
      />
    </div>
  );
}
