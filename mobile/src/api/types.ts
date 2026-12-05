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

export type SocialPost = {
  id: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  hashtags: string[];
  topics: Array<{ id: string; name: string; slug: string }>;
  user: SocialUser;
};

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
};
