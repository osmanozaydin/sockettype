export type StationSocketSummary = {
  id: number;
};

export type StationSummary = {
  id: number;
  lat: number;
  lng: number;
  green: string;
  brand: string;
  title: string;
  sockets: StationSocketSummary[];
  available: boolean;
};

export type StationDetail = {
  id: number;
  title: string;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  reportUrl: string | null;
  reservationUrl: string | null;
  operatortitle: string;
  serviceType: string;
  green: string;
  brand: string;
  smart: string;
  sockets: Array<{
    id: number;
    type: string;
    subType: string;
    socketNumber: string;
    price: number;
    power: number;
    availability: Array<{ status: string }>;
    now?: { status: string; since: string | null };
  }>;
  paymentTypes: Array<{ name: string }>;
};

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  username?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  birthDate?: string | null;
  role?: string;
  emailVerified?: boolean;
  isPrivate?: boolean;
  /** SMTP yapılandırılmışsa ve e-posta doğrulanmamışsa true */
  verificationRequired?: boolean;
  restrictions?: Restrictions;
  unreadNotifications?: number;
};

export type Restrictions = {
  banned: boolean;
  bannedUntil: string | null;
  postBanUntil: string | null;
  commentBanUntil: string | null;
  followBanUntil: string | null;
  dmBanUntil: string | null;
};

export type StationsResponse = {
  count: number;
  total: number;
  brands: string[];
  stations: StationSummary[];
  source: string;
  fetchedAt: number;
};

export type UserVehicle = {
  id: string;
  userId: string;
  brand: string;
  model: string;
  variant: string | null;
  wltpKm: number;
  plate: string | null;
  nickname: string | null;
  catalogId: string;
  createdAt: string;
  updatedAt: string;
};

export type CatalogVariant = {
  id: string;
  brand: string;
  model: string;
  variant: string;
  wltpKm: number;
  batteryKwh?: number;
};

export type GeoPlace = {
  label: string;
  lat: number;
  lng: number;
};

export type RoutePlanStop = {
  order: number;
  stationId: number;
  title: string;
  brand: string;
  lat: number;
  lng: number;
  alongRouteKm: number;
  arriveSoc: number;
  departSoc: number;
  available: boolean;
  locked?: boolean;
  socketType?: "DC" | "AC" | null;
  powerKw?: number | null;
  pricePerKwh?: number | null;
  chargeMin?: number | null;
  cost?: number | null;
  warning?: string | null;
};

export type RouteStrategy = "auto" | "fastest" | "cheapest" | "comfort";
export type SocketFilter = "any" | "dc" | "ac";

export type RouteWaypoint = {
  label: string;
  lat: number;
  lng: number;
  alongRouteKm: number;
  arriveSoc: number;
  warning?: string | null;
};

export type RouteViaItem =
  | { kind: "charge"; stationId: number }
  | { kind: "waypoint"; lat: number; lng: number; label: string };

/** Rota koridorundaki istasyon (değiştir / ekle listesi) */
export type CorridorStation = {
  id: number;
  title: string;
  brand: string;
  lat: number;
  lng: number;
  available: boolean;
  alongKm: number;
  offsetKm: number;
  dcKw: number | null;
  acKw: number | null;
  dcPrice: number | null;
  acPrice: number | null;
  known: boolean;
};

export type Club = {
  key: string;
  name: string;
  brand: string;
  model: string;
  members: number;
  joined: boolean;
  ownsVehicle: boolean;
};

export type RoutePlan = {
  ok: boolean;
  error?: string;
  code?: "NEEDS_OTHER_BRANDS" | string;
  effectiveWltpKm: number;
  totalDistanceKm: number;
  durationSec: number;
  stops: RoutePlanStop[];
  estimatedArrivalSoc: number;
  coords: [number, number][];
  origin: GeoPlace;
  destination: GeoPlace;
  startSoc: number;
  endSoc: number;
  chargeTargetSoc: number;
  preferredBrands?: string[];
  brandMode?: "preferred" | "all";
  usedBrands?: string[];
  llmNotes?: string;
  llmUsed?: boolean;
  strategy?: RouteStrategy;
  socketFilter?: SocketFilter;
  waypoints?: RouteWaypoint[];
  warnings?: string[];
  chargeTimeSec?: number | null;
  chargeCost?: number | null;
  edited?: boolean;
};

export type RoutePreset = {
  key: number;
  place: GeoPlace;
};

export type UserSettings = {
  id: string;
  userId: string;
  defaultEndSoc: number;
  chargeTargetSoc: number;
  routeStrategy?: RouteStrategy;
  socketFilter?: SocketFilter;
};

export type BrandItem = {
  id: string;
  name: string;
};

export type SavedRouteSummary = {
  id: string;
  title: string;
  originLabel: string;
  originLat: number;
  originLng: number;
  destinationLabel: string;
  destinationLat: number;
  destinationLng: number;
  plan: RoutePlan;
  createdAt: string;
  updatedAt?: string;
};

export type SocialUser = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
};

export type SocialSearchUser = SocialUser & {
  bio: string | null;
  followersCount: number;
  postsCount: number;
  following: boolean;
  requested?: boolean;
  isMe: boolean;
};

export type SocialPost = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  savedByMe?: boolean;
  hashtags: string[];
  topics: Array<{ id: string; name: string; slug: string }>;
  stations?: PostStationTag[];
  brands?: PostBrandTag[];
  route?: SharedRoute | null;
  club?: { key: string; name: string } | null;
  user: SocialUser;
};

/** Gönderide paylaşılan rotanın hafif önizlemesi. */
export type RoutePreview = {
  line: [number, number][];
  stops: { lat: number; lng: number; title: string; brand: string }[];
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
};

export type SharedRoute = {
  title: string;
  originLabel: string;
  destinationLabel: string;
  distanceKm: number;
  durationSec: number;
  stopCount: number;
  saveCount: number;
  brands: string[];
  preview: RoutePreview;
};

export type PostStationTag = { id: number; name: string; brand: string | null };
export type PostBrandTag = { id: string; name: string };

export type SocialComment = {
  id: string;
  text: string;
  createdAt: string;
  user: SocialUser;
  canDelete: boolean;
};

type StoryOverlayBase = {
  id: string;
  /** Karenin genişliğine/yüksekliğine göre 0–1 merkez konumu */
  x: number;
  y: number;
  /** Kare genişliğine oranla yazı boyutu */
  size: number;
  rotation: number;
};

export type StoryOverlay =
  | (StoryOverlayBase & {
      type: "text";
      text: string;
      color: string;
      style: "plain" | "solid" | "soft";
    })
  | (StoryOverlayBase & { type: "location"; label: string; lat?: number; lng?: number })
  | (StoryOverlayBase & { type: "mention"; username: string; userId?: string });

export type SocialStory = {
  id: string;
  imageUrl: string;
  mediaUrl?: string;
  mediaType?: "image" | "video";
  overlays?: StoryOverlay[];
  text: string | null;
  createdAt: string;
};

export type SocialStoryGroup = {
  user: SocialUser;
  stories: SocialStory[];
};

export type SocialProfile = {
  id: string;
  name: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isMe: boolean;
  following: boolean;
  /** Gizli hesaba gönderilmiş, onay bekleyen takip isteği */
  requested?: boolean;
  blockedByMe?: boolean;
  isPrivate?: boolean;
  /** Gizli hesap ve takipçisi değilim: içerik kapalı */
  locked?: boolean;
};

export type FollowRequestItem = {
  id: string;
  createdAt: string;
  user: SocialUser;
};

export type FollowListUser = SocialUser & {
  bio: string | null;
  following: boolean;
  requested?: boolean;
  isMe: boolean;
};

export type AppNotification = {
  id: string;
  type:
    | "like"
    | "comment"
    | "follow"
    | "mention"
    | "story_mention"
    | "dm"
    | "moderation"
    | "report_resolved"
    | "missed_call"
    | string;
  text: string | null;
  read: boolean;
  createdAt: string;
  actor: SocialUser | null;
  post: { id: string; text: string; imageUrl: string | null } | null;
  commentId: string | null;
  followingBack: boolean;
  /** follow_request: istek hâlâ onay bekliyor mu */
  requestPending?: boolean;
};

export type ReportTarget = "post" | "comment" | "story" | "user" | "station_comment" | "message";
export type ReportReason =
  | "spam"
  | "harassment"
  | "hate"
  | "sexual"
  | "violence"
  | "misinformation"
  | "impersonation"
  | "other";

export type BlockedUser = SocialUser & { blockedAt: string };

export type StationStatus = "working" | "broken" | "busy" | "charged";

export type StationCommunity = {
  status: { status: StationStatus; at: string; note: string | null } | null;
  last24h: Partial<Record<StationStatus, number>>;
  rating: { avg: number; count: number } | null;
  reports: Array<{ id: string; status: StationStatus; note: string | null; createdAt: string; user: SocialUser }>;
  comments: Array<{
    id: string;
    text: string;
    imageUrl: string | null;
    rating: number | null;
    createdAt: string;
    user: SocialUser;
    mine: boolean;
  }>;
  posts: SocialPost[];
};

export type DmDevice = { id: string; userId: string; publicKey: string; label: string; createdAt: string };

export type DmConversation = {
  id: string;
  user: SocialUser;
  lastMessageAt: string;
  lastFromMe: boolean;
  hasMessages: boolean;
  unread: number;
};

export type DmRawMessage = {
  id: string;
  senderId: string;
  senderDeviceId: string;
  senderPublicKey: string | null;
  createdAt: string;
  nonce: string | null;
  ciphertext: string | null;
};

export type DmEnvelope = { deviceId: string; nonce: string; ciphertext: string };
