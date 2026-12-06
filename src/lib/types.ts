export type StationSocketSummary = {
  id: number;
};

export type StationSummary = {
  id: number;
  lat: number;
  lng: number;
  green: "EVET" | "HAYIR" | string;
  brand: string;
  title: string;
  sockets: StationSocketSummary[];
  available: boolean;
};

export type SocketAvailability = {
  id: number;
  active: number;
  status: string;
  startTime: string;
  endTime: string;
  reservationid: number;
};

export type StationSocket = {
  id: number;
  type: string;
  subType: string;
  socketNumber: string;
  price: number;
  power: number;
  prices: unknown[];
  availability: SocketAvailability[];
  /** Sunucunun hesapladığı anlık durum (bkz. socket-status.ts) */
  now?: { status: string; since: string | null };
};

export type PaymentType = {
  name: string;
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
  operatorid: string;
  operatortitle: string;
  licenceActive: boolean;
  licenceStatus: number;
  stationActive: boolean;
  serviceType: string;
  green: string;
  brand: string;
  cityid: string;
  districtid: string;
  smart: string;
  sockets: StationSocket[];
  paymentTypes: PaymentType[];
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
  restrictions?: {
    banned: boolean;
    bannedUntil: string | null;
    postBanUntil: string | null;
    commentBanUntil: string | null;
    followBanUntil: string | null;
    dmBanUntil: string | null;
  };
  unreadNotifications?: number;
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
